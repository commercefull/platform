# Azure Configuration
variable "subscription_id" {
  description = "Azure Subscription ID"
  type        = string
}

variable "location" {
  description = "Azure Region"
  type        = string
  default     = "East US 2"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "prod"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Environment must be one of: dev, staging, prod"
  }
}

# Application Configuration
variable "app_name" {
  description = "Application name"
  type        = string
  default     = "commercefull"
}

variable "domain" {
  description = "Domain name for the application"
  type        = string
}

variable "container_image" {
  description = "Container image URL (e.g. commercefullacr.azurecr.io/commercefull:latest)"
  type        = string
}

variable "container_cpu" {
  description = "Container CPU cores"
  type        = number
  default     = 0.5
}

variable "container_memory" {
  description = "Container memory"
  type        = string
  default     = "1Gi"
}

# Database Configuration
variable "db_sku" {
  description = "Database SKU"
  type        = string
  default     = "GP_Standard_D2s_v3"
}

variable "db_storage_mb" {
  description = "Database storage in MB"
  type        = number
  default     = 32768
}

variable "db_backup_retention_days" {
  description = "Database backup retention in days"
  type        = number
  default     = 7
}

# Storage Configuration
variable "storage_account_tier" {
  description = "Storage account tier"
  type        = string
  default     = "Standard"
}

variable "storage_replication_type" {
  description = "Storage replication type"
  type        = string
  default     = "LRS"
}

# Networking Configuration
variable "create_dns_zone" {
  description = "Create DNS zone in Azure"
  type        = bool
  default     = false
}

variable "frontdoor_sku" {
  description = "Front Door SKU. Premium_AzureFrontDoor enables OWASP managed WAF rules and bot protection."
  type        = string
  default     = "Standard_AzureFrontDoor"

  validation {
    condition     = contains(["Standard_AzureFrontDoor", "Premium_AzureFrontDoor"], var.frontdoor_sku)
    error_message = "frontdoor_sku must be Standard_AzureFrontDoor or Premium_AzureFrontDoor"
  }
}

variable "enable_frontdoor" {
  description = "Enable Azure Front Door CDN"
  type        = bool
  default     = true
}

# Monitoring Configuration
variable "log_retention_days" {
  description = "Log retention in days"
  type        = number
  default     = 30
}

variable "enable_monitoring" {
  description = "Enable Azure Monitor"
  type        = bool
  default     = true
}

# Security Configuration
variable "enable_key_vault" {
  description = "Enable Azure Key Vault"
  type        = bool
  default     = true
}

variable "key_vault_sku" {
  description = "Key Vault SKU"
  type        = string
  default     = "standard"
}

# Scaling Configuration
variable "min_replicas" {
  description = "Minimum container replicas"
  type        = number
  default     = 1
}

variable "max_replicas" {
  description = "Maximum container replicas"
  type        = number
  default     = 10
}

# Tags
variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}

# Event Bus Configuration
variable "event_bus_provider" {
  description = "Event bus provider for the app runtime (memory|postgres|gcp-pubsub|aws-sqs|azure-servicebus)"
  type        = string
  # 'postgres' outbox: 'memory' cannot cross replicas and the web app runs
  # with EVENT_CONSUMER_DISABLED once the worker app is split out (INFRA-11).
  default = "postgres"

  validation {
    condition     = contains(["memory", "postgres", "gcp-pubsub", "aws-sqs", "azure-servicebus"], var.event_bus_provider)
    error_message = "event_bus_provider must be one of: memory, postgres, gcp-pubsub, aws-sqs, azure-servicebus"
  }
}

variable "enable_servicebus" {
  description = "Provision Service Bus namespace + topic + subscription (use with event_bus_provider = azure-servicebus)"
  type        = bool
  default     = false
}

variable "servicebus_max_delivery_count" {
  description = "Delivery attempts before an event is dead-lettered"
  type        = number
  default     = 10
}
