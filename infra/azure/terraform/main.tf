terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
  }

  backend "azurerm" {
    resource_group_name  = "commercefull-tfstate"
    storage_account_name = "commercefulltfstate"
    container_name       = "tfstate"
    key                  = "terraform.tfstate"
  }
}

provider "azurerm" {
  features {}
}

# Resource Group
resource "azurerm_resource_group" "rg" {
  name     = "${var.app_name}-rg-${var.environment}"
  location = var.location

  tags = {
    Environment = var.environment
    Project     = var.app_name
    ManagedBy   = "terraform"
  }
}

# ── Networking (INFRA-09: private connectivity for PostgreSQL) ─────────────
resource "azurerm_virtual_network" "vnet" {
  name                = "${var.app_name}-vnet-${var.environment}"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  address_space       = ["10.0.0.0/16"]
}

# Container App Environment requires a dedicated subnet (/23 minimum on
# the consumption-only plan)
resource "azurerm_subnet" "app" {
  name                 = "${var.app_name}-app-subnet"
  resource_group_name  = azurerm_resource_group.rg.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.0.0/23"]

  delegation {
    name = "containerapps"
    service_delegation {
      name    = "Microsoft.App/environments"
      actions = ["Microsoft.Network/virtualNetworks/subnets/join/action"]
    }
  }
}

# Delegated subnet — required for VNet-integrated Flexible Server
resource "azurerm_subnet" "db" {
  name                 = "${var.app_name}-db-subnet"
  resource_group_name  = azurerm_resource_group.rg.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.2.0/28"]

  delegation {
    name = "postgresql"
    service_delegation {
      name = "Microsoft.DBforPostgreSQL/flexibleServers"
      actions = [
        "Microsoft.Network/virtualNetworks/subnets/join/action",
      ]
    }
  }
}

resource "azurerm_private_dns_zone" "postgres" {
  name                = "privatelink.postgres.database.azure.com"
  resource_group_name = azurerm_resource_group.rg.name
}

resource "azurerm_private_dns_zone_virtual_network_link" "postgres" {
  # azurerm 4.x syntax — `private_dns_zone_id` replaces the
  # name/resource_group_name pair only in provider 5.x.
  name                  = "${var.app_name}-db-dns-link"
  resource_group_name   = azurerm_resource_group.rg.name
  private_dns_zone_name = azurerm_private_dns_zone.postgres.name
  virtual_network_id    = azurerm_virtual_network.vnet.id
}

# Container App Environment
locals {
  # INFRA-10: with Front Door Premium, traffic reaches the Container Apps
  # environment over Private Link — the environment goes internal-only and
  # public ingress is disabled entirely.
  frontdoor_private_link = var.frontdoor_sku == "Premium_AzureFrontDoor"
}

resource "azurerm_container_app_environment" "env" {
  name                       = "${var.app_name}-env-${var.environment}"
  location                   = azurerm_resource_group.rg.location
  resource_group_name        = azurerm_resource_group.rg.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.workspace.id
  infrastructure_subnet_id   = azurerm_subnet.app.id

  # Internal-only ingress when Front Door Premium Private Link is in use.
  internal_load_balancer_enabled = local.frontdoor_private_link
}

# PostgreSQL Flexible Server — private access only via the delegated subnet
resource "azurerm_postgresql_flexible_server" "db" {
  name                  = "${var.app_name}-db-${var.environment}"
  location              = azurerm_resource_group.rg.location
  resource_group_name   = azurerm_resource_group.rg.name
  version               = "18"
  sku_name              = var.db_sku
  storage_mb            = var.db_storage_mb
  backup_retention_days = var.db_backup_retention_days

  administrator_login    = var.app_name
  administrator_password = random_password.db_password.result

  delegated_subnet_id           = azurerm_subnet.db.id
  private_dns_zone_id           = azurerm_private_dns_zone.postgres.id
  public_network_access_enabled = false

  zone = "1"

  depends_on = [azurerm_private_dns_zone_virtual_network_link.postgres]

  tags = {
    Environment = var.environment
    Purpose     = "database"
  }
}

# PostgreSQL Database
resource "azurerm_postgresql_flexible_server_database" "db" {
  name      = var.app_name
  server_id = azurerm_postgresql_flexible_server.db.id
  collation = "en_US.utf8"
  charset   = "utf8"
}

# Random password for database (URL-safe specials so DATABASE_URL parses correctly)
resource "random_password" "db_password" {
  length           = 32
  special          = true
  override_special = "-_"
}

# SECURITY: TLS-only connections to PostgreSQL
resource "azurerm_postgresql_flexible_server_configuration" "require_tls" {
  name      = "require_secure_transport"
  server_id = azurerm_postgresql_flexible_server.db.id
  value     = "on"
}

resource "azurerm_postgresql_flexible_server_configuration" "min_tls" {
  name      = "ssl_min_protocol_version"
  server_id = azurerm_postgresql_flexible_server.db.id
  value     = "TLSv1.2"
}

# SECURITY: independent secret per auth realm — a shared JWT secret would let a
# customer token authenticate against the organization/admin APIs.
resource "random_password" "app_secrets" {
  for_each = toset(["customer-jwt-secret", "organization-jwt-secret", "admin-jwt-secret", "b2b-jwt-secret", "cookie-secret"])

  length  = 64
  special = false
}

# Storage Account
resource "azurerm_storage_account" "storage" {
  name                     = "commercefullstorage${random_string.storage_suffix.result}"
  location                 = azurerm_resource_group.rg.location
  resource_group_name      = azurerm_resource_group.rg.name
  account_tier             = var.storage_account_tier
  account_replication_type = var.storage_replication_type
  account_kind             = "StorageV2"

  # SECURITY: TLS 1.2+, HTTPS only, no anonymous blob access
  min_tls_version                 = "TLS1_2"
  https_traffic_only_enabled      = true
  allow_nested_items_to_be_public = false

  blob_properties {
    delete_retention_policy {
      days = 14
    }
    container_delete_retention_policy {
      days = 14
    }
  }

  tags = {
    Environment = var.environment
    Purpose     = "media-storage"
  }
}

# Storage Container
resource "azurerm_storage_container" "media" {
  name               = "media"
  storage_account_id = azurerm_storage_account.storage.id
  # SECURITY: private — serve media via SAS URLs or Front Door, never anonymous listing/reads
  container_access_type = "private"
}

# Log Analytics Workspace
resource "azurerm_log_analytics_workspace" "workspace" {
  name                = "${var.app_name}-logs-${var.environment}"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "PerGB2018"
  retention_in_days   = var.log_retention_days

  tags = {
    Environment = var.environment
    Purpose     = "monitoring"
  }
}

# Application Insights
resource "azurerm_application_insights" "appinsights" {
  name                = "${var.app_name}-appinsights-${var.environment}"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  application_type    = "web"

  tags = {
    Environment = var.environment
    Purpose     = "monitoring"
  }
}

# Key Vault
resource "azurerm_key_vault" "kv" {
  name                        = "${var.app_name}-kv-${var.environment}"
  location                    = azurerm_resource_group.rg.location
  resource_group_name         = azurerm_resource_group.rg.name
  enabled_for_disk_encryption = true
  tenant_id                   = data.azurerm_client_config.current.tenant_id
  soft_delete_retention_days  = 90
  # SECURITY: prevents a compromised identity from permanently destroying secrets
  purge_protection_enabled = true

  sku_name = "standard"

  # Required in azurerm 4.x — selects the data-plane auth model. `false`
  # keeps the access-policy model used by azurerm_key_vault_access_policy
  # below; switching to `true` (Azure RBAC) requires replacing those with
  # azurerm_role_assignment resources or all secret access is lost.
  rbac_authorization_enabled = false

  tags = {
    Environment = var.environment
    Purpose     = "secrets"
  }
}

# Key Vault Access Policy — app identity (read secrets at runtime)
resource "azurerm_key_vault_access_policy" "kv_policy" {
  key_vault_id = azurerm_key_vault.kv.id
  tenant_id    = data.azurerm_client_config.current.tenant_id
  object_id    = azurerm_user_assigned_identity.app.principal_id

  secret_permissions = [
    "Get",
    "List"
  ]
}

# Key Vault Access Policy — the Terraform deployer identity. Without it,
# azurerm_key_vault_secret resources fail on a fresh apply (INFRA-11).
resource "azurerm_key_vault_access_policy" "kv_deployer_policy" {
  key_vault_id = azurerm_key_vault.kv.id
  tenant_id    = data.azurerm_client_config.current.tenant_id
  object_id    = data.azurerm_client_config.current.object_id

  secret_permissions = [
    "Get",
    "List",
    "Set",
    "Delete",
    "Purge",
    "Recover"
  ]
}

# User Assigned Identity
resource "azurerm_user_assigned_identity" "app" {
  name                = "${var.app_name}-identity-${var.environment}"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name

  tags = {
    Environment = var.environment
    Purpose     = "identity"
  }
}

# Database URL Secret
resource "azurerm_key_vault_secret" "database_url" {
  name         = "DATABASE-URL"
  value        = "postgresql://${var.app_name}:${random_password.db_password.result}@${azurerm_postgresql_flexible_server.db.fqdn}/${var.app_name}"
  key_vault_id = azurerm_key_vault.kv.id
  depends_on   = [azurerm_key_vault_access_policy.kv_deployer_policy]
}

# Session Secret
resource "azurerm_key_vault_secret" "session_secret" {
  name         = "SESSION-SECRET"
  value        = random_password.session_secret.result
  key_vault_id = azurerm_key_vault.kv.id
  depends_on   = [azurerm_key_vault_access_policy.kv_deployer_policy]
}

# Per-realm JWT + cookie secrets (W-15/Z-08: referenced by the app identity,
# never embedded as plaintext values in the container app definition)
resource "azurerm_key_vault_secret" "app_secrets" {
  for_each     = random_password.app_secrets
  name         = each.key
  value        = each.value.result
  key_vault_id = azurerm_key_vault.kv.id
  depends_on   = [azurerm_key_vault_access_policy.kv_deployer_policy]
}

resource "azurerm_key_vault_secret" "database_password" {
  name         = "database-password"
  value        = random_password.db_password.result
  key_vault_id = azurerm_key_vault.kv.id
  depends_on   = [azurerm_key_vault_access_policy.kv_deployer_policy]
}

resource "azurerm_key_vault_secret" "servicebus_connection_string" {
  count        = var.enable_servicebus ? 1 : 0
  name         = "servicebus-connection-string"
  value        = azurerm_servicebus_namespace_authorization_rule.app[0].primary_connection_string
  key_vault_id = azurerm_key_vault.kv.id
  depends_on   = [azurerm_key_vault_access_policy.kv_deployer_policy]
}

# Random session secret
resource "random_password" "session_secret" {
  length  = 64
  special = false
}

# Random string for storage account
resource "random_string" "storage_suffix" {
  length  = 8
  special = false
  upper   = false
}

# Container App
resource "azurerm_container_app" "app" {
  name                         = "${var.app_name}-app-${var.environment}"
  resource_group_name          = azurerm_resource_group.rg.name
  container_app_environment_id = azurerm_container_app_environment.env.id
  revision_mode                = "Single"

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.app.id]
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = var.max_replicas

    container {
      name   = var.app_name
      image  = var.container_image
      cpu    = var.container_cpu
      memory = var.container_memory

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      # The app binds PORT (defaults to 10000); ingress targets 3000
      env {
        name  = "PORT"
        value = "3000"
      }

      env {
        name  = "DOMAIN"
        value = "https://${var.domain}"
      }

      env {
        name  = "STORAGE_ACCOUNT"
        value = azurerm_storage_account.storage.name
      }

      env {
        name  = "POSTGRES_HOST"
        value = azurerm_postgresql_flexible_server.db.fqdn
      }

      env {
        name  = "POSTGRES_PORT"
        value = "5432"
      }

      env {
        name  = "POSTGRES_DB"
        value = azurerm_postgresql_flexible_server_database.db.name
      }

      env {
        name  = "POSTGRES_USER"
        value = var.app_name
      }

      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }

      env {
        name        = "SESSION_SECRET"
        secret_name = "session-secret"
      }

      env {
        name        = "POSTGRES_PASSWORD"
        secret_name = "database-password"
      }

      # Azure Database for PostgreSQL certificates chain to a public root → full verification
      env {
        name  = "POSTGRES_SSL"
        value = "true"
      }

      env {
        name  = "ALLOWED_ORIGINS"
        value = "https://${var.domain},https://www.${var.domain}"
      }

      env {
        name  = "COOKIE_DOMAIN"
        value = var.domain
      }

      # Front Door → Container Apps ingress → app
      env {
        name  = "TRUST_PROXY"
        value = "2"
      }

      # SECURITY: only accept traffic that came through *our* Front Door profile
      env {
        name  = "ORIGIN_VERIFY_HEADER"
        value = "x-azure-fdid"
      }

      env {
        name  = "ORIGIN_VERIFY_SECRET"
        value = azurerm_cdn_frontdoor_profile.frontdoor.resource_guid
      }

      env {
        name        = "CUSTOMER_JWT_SECRET"
        secret_name = "customer-jwt-secret"
      }

      env {
        name        = "ORGANIZATION_JWT_SECRET"
        secret_name = "organization-jwt-secret"
      }

      env {
        name        = "ADMIN_JWT_SECRET"
        secret_name = "admin-jwt-secret"
      }

      env {
        name        = "B2B_JWT_SECRET"
        secret_name = "b2b-jwt-secret"
      }

      env {
        name        = "COOKIE_SECRET"
        secret_name = "cookie-secret"
      }

      env {
        name  = "EVENT_BUS_PROVIDER"
        value = var.event_bus_provider
      }

      # Cron + event consumption live on the dedicated worker app
      # (azurerm_container_app.worker) — web replicas must not each
      # schedule jobs (INFRA-11).
      env {
        name  = "CRON_DISABLED"
        value = "1"
      }

      env {
        name  = "EVENT_CONSUMER_DISABLED"
        value = "1"
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name  = "AZURE_SERVICE_BUS_TOPIC"
          value = azurerm_servicebus_topic.events[0].name
        }
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name  = "AZURE_SERVICE_BUS_SUBSCRIPTION"
          value = azurerm_servicebus_subscription.events[0].name
        }
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name        = "AZURE_SERVICE_BUS_CONNECTION_STRING"
          secret_name = "servicebus-connection-string"
        }
      }
    }
  }

  ingress {
    # INFRA-10: with Front Door Premium the env is internal-only (Private
    # Link), so external ingress is off. On Standard SKU ingress stays
    # external with the app's X-Azure-FDID origin check as enforcement.
    external_enabled = !local.frontdoor_private_link
    target_port      = 3000

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  secret {
    name                = "database-url"
    key_vault_secret_id = azurerm_key_vault_secret.database_url.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  secret {
    name                = "session-secret"
    key_vault_secret_id = azurerm_key_vault_secret.session_secret.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  secret {
    name                = "database-password"
    key_vault_secret_id = azurerm_key_vault_secret.database_password.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  dynamic "secret" {
    for_each = var.enable_servicebus ? [1] : []
    content {
      name                = "servicebus-connection-string"
      key_vault_secret_id = azurerm_key_vault_secret.servicebus_connection_string[0].id
      identity            = azurerm_user_assigned_identity.app.id
    }
  }

  dynamic "secret" {
    for_each = azurerm_key_vault_secret.app_secrets
    content {
      name                = secret.key
      key_vault_secret_id = secret.value.id
      identity            = azurerm_user_assigned_identity.app.id
    }
  }

  depends_on = [azurerm_key_vault_access_policy.kv_policy]

  tags = {
    Environment = var.environment
    Purpose     = "application"
  }
}

# Dedicated worker app — single replica running worker.mjs (cron + event
# consumer). No ingress: it only needs outbound connectivity (INFRA-11).
resource "azurerm_container_app" "worker" {
  name                         = "${var.app_name}-worker-${var.environment}"
  resource_group_name          = azurerm_resource_group.rg.name
  container_app_environment_id = azurerm_container_app_environment.env.id
  revision_mode                = "Single"

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.app.id]
  }

  template {
    min_replicas = 1
    max_replicas = 1

    container {
      name    = "${var.app_name}-worker"
      image   = var.container_image
      cpu     = var.container_cpu
      memory  = var.container_memory
      command = ["node", "./worker.mjs"]

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "PORT"
        value = "3001"
      }

      env {
        name  = "POSTGRES_HOST"
        value = azurerm_postgresql_flexible_server.db.fqdn
      }

      env {
        name  = "POSTGRES_PORT"
        value = "5432"
      }

      env {
        name  = "POSTGRES_DB"
        value = azurerm_postgresql_flexible_server_database.db.name
      }

      env {
        name  = "POSTGRES_USER"
        value = var.app_name
      }

      env {
        name  = "POSTGRES_APPLICATION_NAME"
        value = "commercefull-worker"
      }

      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }

      env {
        name        = "SESSION_SECRET"
        secret_name = "session-secret"
      }

      env {
        name        = "POSTGRES_PASSWORD"
        secret_name = "database-password"
      }

      env {
        name  = "POSTGRES_SSL"
        value = "true"
      }

      env {
        name        = "CUSTOMER_JWT_SECRET"
        secret_name = "customer-jwt-secret"
      }

      env {
        name        = "ORGANIZATION_JWT_SECRET"
        secret_name = "organization-jwt-secret"
      }

      env {
        name        = "ADMIN_JWT_SECRET"
        secret_name = "admin-jwt-secret"
      }

      env {
        name        = "B2B_JWT_SECRET"
        secret_name = "b2b-jwt-secret"
      }

      env {
        name        = "COOKIE_SECRET"
        secret_name = "cookie-secret"
      }

      env {
        name  = "EVENT_BUS_PROVIDER"
        value = var.event_bus_provider
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name  = "AZURE_SERVICE_BUS_TOPIC"
          value = azurerm_servicebus_topic.events[0].name
        }
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name  = "AZURE_SERVICE_BUS_SUBSCRIPTION"
          value = azurerm_servicebus_subscription.events[0].name
        }
      }

      dynamic "env" {
        for_each = var.enable_servicebus ? [1] : []
        content {
          name        = "AZURE_SERVICE_BUS_CONNECTION_STRING"
          secret_name = "servicebus-connection-string"
        }
      }
    }
  }

  secret {
    name                = "database-url"
    key_vault_secret_id = azurerm_key_vault_secret.database_url.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  secret {
    name                = "session-secret"
    key_vault_secret_id = azurerm_key_vault_secret.session_secret.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  secret {
    name                = "database-password"
    key_vault_secret_id = azurerm_key_vault_secret.database_password.id
    identity            = azurerm_user_assigned_identity.app.id
  }

  dynamic "secret" {
    for_each = var.enable_servicebus ? [1] : []
    content {
      name                = "servicebus-connection-string"
      key_vault_secret_id = azurerm_key_vault_secret.servicebus_connection_string[0].id
      identity            = azurerm_user_assigned_identity.app.id
    }
  }

  dynamic "secret" {
    for_each = azurerm_key_vault_secret.app_secrets
    content {
      name                = secret.key
      key_vault_secret_id = secret.value.id
      identity            = azurerm_user_assigned_identity.app.id
    }
  }

  depends_on = [azurerm_key_vault_access_policy.kv_policy]

  tags = {
    Environment = var.environment
    Purpose     = "worker"
  }
}

# Azure Front Door (CDN)
resource "azurerm_cdn_frontdoor_profile" "frontdoor" {
  name                = "${var.app_name}-frontdoor-${var.environment}"
  resource_group_name = azurerm_resource_group.rg.name
  sku_name            = var.frontdoor_sku

  tags = {
    Environment = var.environment
    Purpose     = "cdn"
  }
}

resource "azurerm_cdn_frontdoor_endpoint" "endpoint" {
  name                     = "${var.app_name}-endpoint-${var.environment}"
  cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.frontdoor.id
}

resource "azurerm_cdn_frontdoor_origin_group" "origin_group" {
  name                     = "${var.app_name}-origin-group-${var.environment}"
  cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.frontdoor.id

  load_balancing {
    sample_size                 = 4
    successful_samples_required = 3
  }

  health_probe {
    path                = "/health"
    protocol            = "Https"
    interval_in_seconds = 100
  }
}

resource "azurerm_cdn_frontdoor_origin" "origin" {
  name                           = "${var.app_name}-origin-${var.environment}"
  cdn_frontdoor_origin_group_id  = azurerm_cdn_frontdoor_origin_group.origin_group.id
  host_name                      = azurerm_container_app.app.ingress[0].fqdn
  http_port                      = 80
  https_port                     = 443
  origin_host_header             = azurerm_container_app.app.ingress[0].fqdn
  certificate_name_check_enabled = true

  # INFRA-10: Front Door Premium → Private Link to the (internal)
  # Container Apps environment. The connection must be approved once in
  # the environment after first apply.
  dynamic "private_link" {
    for_each = local.frontdoor_private_link ? [1] : []
    content {
      request_message        = "Front Door Private Link to commercefull Container Apps environment"
      target_type            = "managedEnvironments"
      location               = azurerm_resource_group.rg.location
      private_link_target_id = azurerm_container_app_environment.env.id
    }
  }
}

resource "azurerm_cdn_frontdoor_route" "route" {
  name                          = "${var.app_name}-route-${var.environment}"
  cdn_frontdoor_endpoint_id     = azurerm_cdn_frontdoor_endpoint.endpoint.id
  cdn_frontdoor_origin_group_id = azurerm_cdn_frontdoor_origin_group.origin_group.id
  cdn_frontdoor_origin_ids      = [azurerm_cdn_frontdoor_origin.origin.id]

  patterns_to_match      = ["/*"]
  supported_protocols    = ["Http", "Https"]
  https_redirect_enabled = true
  forwarding_protocol    = "HttpsOnly"

  cdn_frontdoor_custom_domain_ids = [
    azurerm_cdn_frontdoor_custom_domain.custom_domain.id,
    azurerm_cdn_frontdoor_custom_domain.www_domain.id,
  ]
}

# SECURITY: WAF on Front Door — per-IP rate limits (all SKUs) + OWASP managed rules (Premium)
resource "azurerm_cdn_frontdoor_firewall_policy" "waf" {
  name                = "${var.app_name}waf${var.environment}"
  resource_group_name = azurerm_resource_group.rg.name
  sku_name            = azurerm_cdn_frontdoor_profile.frontdoor.sku_name
  enabled             = true
  mode                = "Prevention"

  custom_rule {
    name                           = "RateLimitAuth"
    enabled                        = true
    priority                       = 1
    type                           = "RateLimitRule"
    rate_limit_duration_in_minutes = 5
    rate_limit_threshold           = 100
    action                         = "Block"

    match_condition {
      match_variable = "RequestUri"
      operator       = "Contains"
      match_values   = ["/login", "/signin", "/signup", "/auth/", "/identity/"]
      transforms     = ["Lowercase"]
    }
  }

  custom_rule {
    name                           = "RateLimitGlobal"
    enabled                        = true
    priority                       = 2
    type                           = "RateLimitRule"
    rate_limit_duration_in_minutes = 5
    rate_limit_threshold           = 3000
    action                         = "Block"

    match_condition {
      match_variable = "RequestUri"
      operator       = "Any"
      match_values   = []
    }
  }

  dynamic "managed_rule" {
    for_each = azurerm_cdn_frontdoor_profile.frontdoor.sku_name == "Premium_AzureFrontDoor" ? [1] : []
    content {
      type    = "Microsoft_DefaultRuleSet"
      version = "2.1"
      action  = "Block"
    }
  }

  dynamic "managed_rule" {
    for_each = azurerm_cdn_frontdoor_profile.frontdoor.sku_name == "Premium_AzureFrontDoor" ? [1] : []
    content {
      type    = "Microsoft_BotManagerRuleSet"
      version = "1.0"
      action  = "Block"
    }
  }
}

resource "azurerm_cdn_frontdoor_security_policy" "waf" {
  name                     = "${var.app_name}-waf-policy-${var.environment}"
  cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.frontdoor.id

  security_policies {
    firewall {
      cdn_frontdoor_firewall_policy_id = azurerm_cdn_frontdoor_firewall_policy.waf.id

      association {
        patterns_to_match = ["/*"]
        domain {
          cdn_frontdoor_domain_id = azurerm_cdn_frontdoor_endpoint.endpoint.id
        }
        domain {
          cdn_frontdoor_domain_id = azurerm_cdn_frontdoor_custom_domain.custom_domain.id
        }
        domain {
          cdn_frontdoor_domain_id = azurerm_cdn_frontdoor_custom_domain.www_domain.id
        }
      }
    }
  }
}

resource "azurerm_cdn_frontdoor_custom_domain" "custom_domain" {
  name                     = "${var.app_name}-domain-${var.environment}"
  cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.frontdoor.id
  host_name                = var.domain

  tls {
    certificate_type = "ManagedCertificate"
  }
}

# www subdomain — ALLOWED_ORIGINS already permits it; without a Front Door
# custom domain, https://www.${var.domain} never reaches the app (INFRA-11).
resource "azurerm_cdn_frontdoor_custom_domain" "www_domain" {
  name                     = "${var.app_name}-www-domain-${var.environment}"
  cdn_frontdoor_profile_id = azurerm_cdn_frontdoor_profile.frontdoor.id
  host_name                = "www.${var.domain}"

  tls {
    certificate_type = "ManagedCertificate"
  }
}

# DNS Zone (if using Azure DNS)
resource "azurerm_dns_zone" "zone" {
  count               = var.create_dns_zone ? 1 : 0
  name                = var.domain
  resource_group_name = azurerm_resource_group.rg.name

  tags = {
    Environment = var.environment
    Purpose     = "dns"
  }
}

# Event bus: Service Bus namespace + topic + subscription.
# Enable with enable_servicebus = true and event_bus_provider = "azure-servicebus".
# Standard SKU is required for topics (Basic only supports queues).
resource "azurerm_servicebus_namespace" "events" {
  count               = var.enable_servicebus ? 1 : 0
  name                = "${var.app_name}-sb-${var.environment}"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "Standard"

  tags = {
    Environment = var.environment
    Purpose     = "events"
  }
}

resource "azurerm_servicebus_topic" "events" {
  count        = var.enable_servicebus ? 1 : 0
  name         = "domain-events"
  namespace_id = azurerm_servicebus_namespace.events[0].id
}

resource "azurerm_servicebus_subscription" "events" {
  count              = var.enable_servicebus ? 1 : 0
  name               = "${var.app_name}-worker"
  topic_id           = azurerm_servicebus_topic.events[0].id
  max_delivery_count = var.servicebus_max_delivery_count
  # Messages exceeding max_delivery_count are dead-lettered automatically.
}

# Scoped SAS rule (send + listen) instead of the root manage key.
resource "azurerm_servicebus_namespace_authorization_rule" "app" {
  count        = var.enable_servicebus ? 1 : 0
  name         = "${var.app_name}-app"
  namespace_id = azurerm_servicebus_namespace.events[0].id
  listen       = true
  send         = true
  manage       = false
}

# Data source for current client config
data "azurerm_client_config" "current" {}

