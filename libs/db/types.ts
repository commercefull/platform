// The TypeScript definitions below are automatically generated.
// Do not touch them, or risk, your modifications being lost.

export enum Table {
  AdminUser = "adminUser",
  AdminUserRole = "adminUserRole",
  AgenticCheckoutIdempotencyRecord = "agenticCheckoutIdempotencyRecord",
  AgenticCheckoutSession = "agenticCheckoutSession",
  AnalyticsCustomerCohort = "analyticsCustomerCohort",
  AnalyticsProductPerformance = "analyticsProductPerformance",
  AnalyticsReportDashboard = "analyticsReportDashboard",
  AnalyticsReportEvent = "analyticsReportEvent",
  AnalyticsReportSnapshot = "analyticsReportSnapshot",
  AnalyticsSalesDaily = "analyticsSalesDaily",
  AnalyticsSearchQuery = "analyticsSearchQuery",
  AssortmentCategoryManualOrder = "assortmentCategoryManualOrder",
  AssortmentCollection = "assortmentCollection",
  AssortmentCollectionMap = "assortmentCollectionMap",
  AssortmentCollectionPublication = "assortmentCollectionPublication",
  AssortmentMerchandisingRule = "assortmentMerchandisingRule",
  AssortmentStore = "assortmentStore",
  AssortmentStoreEntry = "assortmentStoreEntry",
  AuditLog = "auditLog",
  AutomationExecutionLog = "automationExecutionLog",
  AutomationRule = "automationRule",
  B2BApprovalWorkflow = "b2bApprovalWorkflow",
  B2BCompany = "b2bCompany",
  B2BQuote = "b2bQuote",
  B2BUser = "b2bUser",
  BackgroundJob = "backgroundJob",
  Basket = "basket",
  BasketAnalytics = "basketAnalytics",
  BasketDiscount = "basketDiscount",
  BasketHistory = "basketHistory",
  BasketItem = "basketItem",
  BasketMerge = "basketMerge",
  CheckoutSession = "checkoutSession",
  CompliancePolicyRule = "compliancePolicyRule",
  ContentBlock = "contentBlock",
  ContentBlockType = "contentBlockType",
  ContentCategorization = "contentCategorization",
  ContentCategory = "contentCategory",
  ContentMedia = "contentMedia",
  ContentMediaFolder = "contentMediaFolder",
  ContentMediaUsage = "contentMediaUsage",
  ContentNavigation = "contentNavigation",
  ContentNavigationItem = "contentNavigationItem",
  ContentPage = "contentPage",
  ContentPagePublication = "contentPagePublication",
  ContentPageTranslation = "contentPageTranslation",
  ContentPageVersion = "contentPageVersion",
  ContentRedirect = "contentRedirect",
  ContentTemplate = "contentTemplate",
  ContentType = "contentType",
  Country = "country",
  Currency = "currency",
  CurrencyExchangeRate = "currencyExchangeRate",
  CurrencyRegion = "currencyRegion",
  Customer = "customer",
  CustomerAddress = "customerAddress",
  CustomerCurrencyPreference = "customerCurrencyPreference",
  CustomerGroup = "customerGroup",
  CustomerGroupMembership = "customerGroupMembership",
  CustomerPasswordReset = "customerPasswordReset",
  CustomerPrice = "customerPrice",
  CustomerPriceList = "customerPriceList",
  CustomerSubscription = "customerSubscription",
  CustomerTaxExemption = "customerTaxExemption",
  CustomerWishlist = "customerWishlist",
  CustomerWishlistItem = "customerWishlistItem",
  DistributionWarehouse = "distributionWarehouse",
  DistributionWarehouseBin = "distributionWarehouseBin",
  DistributionWarehouseZone = "distributionWarehouseZone",
  FraudBlacklist = "fraudBlacklist",
  FraudCheck = "fraudCheck",
  FraudRule = "fraudRule",
  Fulfillment = "fulfillment",
  FulfillmentItem = "fulfillmentItem",
  FulfillmentLocation = "fulfillmentLocation",
  FulfillmentPartner = "fulfillmentPartner",
  GdprCookieConsent = "gdprCookieConsent",
  GdprDataRequest = "gdprDataRequest",
  IdempotencyKey = "idempotencyKey",
  IdentityOidcProvider = "identityOidcProvider",
  IdentityRefreshTokens = "identityRefreshTokens",
  IdentityRolePolicy = "identityRolePolicy",
  IdentitySamlProvider = "identitySamlProvider",
  IdentityScimProvisioningRecord = "identityScimProvisioningRecord",
  IdentitySocialAccount = "identitySocialAccount",
  IdentityStoreUser = "identityStoreUser",
  IdentityTokenBlacklist = "identityTokenBlacklist",
  IdentityUserSession = "identityUserSession",
  ImportError = "importError",
  ImportJob = "importJob",
  ImportMapping = "importMapping",
  Integration = "integration",
  IntegrationCredential = "integrationCredential",
  IntegrationLog = "integrationLog",
  IntegrationSubscription = "integrationSubscription",
  InventoryAllocation = "inventoryAllocation",
  InventoryAllocationRule = "inventoryAllocationRule",
  InventoryLevel = "inventoryLevel",
  InventoryLocation = "inventoryLocation",
  InventoryPool = "inventoryPool",
  InventoryPoolLocation = "inventoryPoolLocation",
  InventoryReservation = "inventoryReservation",
  InventoryStockAlert = "inventoryStockAlert",
  InventoryStockReservation = "inventoryStockReservation",
  InventoryTransaction = "inventoryTransaction",
  InventoryTransactionType = "inventoryTransactionType",
  KnexMigrations = "knexMigrations",
  KnexMigrationsLock = "knexMigrations_lock",
  Language = "language",
  Locale = "locale",
  LocalizationCategoryTranslation = "localizationCategoryTranslation",
  LoyaltyPoints = "loyaltyPoints",
  LoyaltyRedemption = "loyaltyRedemption",
  LoyaltyReward = "loyaltyReward",
  LoyaltyTier = "loyaltyTier",
  LoyaltyTransaction = "loyaltyTransaction",
  Market = "market",
  MarketplaceCommissionRule = "marketplaceCommissionRule",
  MarketplaceVendor = "marketplaceVendor",
  MarketplaceVendorPayout = "marketplaceVendorPayout",
  Media = "media",
  MembershipBenefit = "membershipBenefit",
  MembershipPayment = "membershipPayment",
  MembershipPlan = "membershipPlan",
  MembershipPlanBenefit = "membershipPlanBenefit",
  MembershipSubscription = "membershipSubscription",
  Notification = "notification",
  NotificationBatch = "notificationBatch",
  NotificationDeliveryLog = "notificationDeliveryLog",
  NotificationDevice = "notificationDevice",
  NotificationEventLog = "notificationEventLog",
  NotificationPreference = "notificationPreference",
  NotificationTemplate = "notificationTemplate",
  NotificationTemplateTranslation = "notificationTemplateTranslation",
  NotificationUnsubscribe = "notificationUnsubscribe",
  NotificationWebhook = "notificationWebhook",
  Order = "order",
  OrderAddress = "orderAddress",
  OrderDiscount = "orderDiscount",
  OrderFulfillment = "orderFulfillment",
  OrderFulfillmentHistory = "orderFulfillmentHistory",
  OrderFulfillmentPackage = "orderFulfillmentPackage",
  OrderItem = "orderItem",
  OrderNote = "orderNote",
  OrderPayment = "orderPayment",
  OrderPaymentHistory = "orderPaymentHistory",
  OrderPaymentRefund = "orderPaymentRefund",
  OrderReturn = "orderReturn",
  OrderReturnItem = "orderReturnItem",
  OrderShipping = "orderShipping",
  OrderShippingRate = "orderShippingRate",
  OrderStatusHistory = "orderStatusHistory",
  OrderTax = "orderTax",
  Organization = "organization",
  OrganizationAddress = "organizationAddress",
  OrganizationPasswordReset = "organizationPasswordReset",
  OrganizationPaymentInfo = "organizationPaymentInfo",
  PagebuilderPageDraft = "pagebuilderPageDraft",
  PaymentBalance = "paymentBalance",
  PaymentDispute = "paymentDispute",
  PaymentFee = "paymentFee",
  PaymentGateway = "paymentGateway",
  PaymentMethod = "paymentMethod",
  PaymentMethodConfig = "paymentMethodConfig",
  PaymentRefund = "paymentRefund",
  PaymentReport = "paymentReport",
  PaymentSettings = "paymentSettings",
  PaymentTerms = "paymentTerms",
  PaymentTransaction = "paymentTransaction",
  PaymentWebhook = "paymentWebhook",
  PlatformEventOutbox = "platformEventOutbox",
  PricingPriceList = "pricingPriceList",
  PricingRule = "pricingRule",
  PricingRuleAdjustment = "pricingRuleAdjustment",
  PricingRuleCondition = "pricingRuleCondition",
  ProcessedEvent = "processedEvent",
  Product = "product",
  ProductAttribute = "productAttribute",
  ProductAttributeGroup = "productAttributeGroup",
  ProductAttributeOption = "productAttributeOption",
  ProductAttributeSet = "productAttributeSet",
  ProductAttributeSetMapping = "productAttributeSetMapping",
  ProductAttributeToGroup = "productAttributeToGroup",
  ProductAttributeValue = "productAttributeValue",
  ProductAttributeValueMap = "productAttributeValueMap",
  ProductBasePrice = "productBasePrice",
  ProductBrand = "productBrand",
  ProductBundle = "productBundle",
  ProductBundleItem = "productBundleItem",
  ProductCategory = "productCategory",
  ProductCategoryMap = "productCategoryMap",
  ProductCurrencyPrice = "productCurrencyPrice",
  ProductDownload = "productDownload",
  ProductImage = "productImage",
  ProductMedia = "productMedia",
  ProductQa = "productQa",
  ProductQaAnswer = "productQaAnswer",
  ProductRelated = "productRelated",
  ProductReview = "productReview",
  ProductReviewMedia = "productReviewMedia",
  ProductReviewVote = "productReviewVote",
  ProductSeo = "productSeo",
  ProductTag = "productTag",
  ProductTierPrice = "productTierPrice",
  ProductToCategory = "productToCategory",
  ProductTranslation = "productTranslation",
  ProductType = "productType",
  ProductVariant = "productVariant",
  Promotion = "promotion",
  PromotionAction = "promotionAction",
  PromotionCart = "promotionCart",
  PromotionCategory = "promotionCategory",
  PromotionCoupon = "promotionCoupon",
  PromotionCouponUsage = "promotionCouponUsage",
  PromotionGiftCard = "promotionGiftCard",
  PromotionGiftCardTransaction = "promotionGiftCardTransaction",
  PromotionProductDiscount = "promotionProductDiscount",
  PromotionProductDiscountCustomerGroup = "promotionProductDiscountCustomerGroup",
  PromotionProductDiscountItem = "promotionProductDiscountItem",
  PromotionRule = "promotionRule",
  PromotionUsage = "promotionUsage",
  RecommendationCandidate = "recommendationCandidate",
  RecommendationCoPurchase = "recommendationCoPurchase",
  RecommendationCoView = "recommendationCoView",
  RecommendationExclusion = "recommendationExclusion",
  RecommendationPopular = "recommendationPopular",
  RecommendationProcessedOrder = "recommendationProcessedOrder",
  RecommendationProductStat = "recommendationProductStat",
  RecommendationRule = "recommendationRule",
  RecommendationTenantStat = "recommendationTenantStat",
  ReportingReportExecution = "reportingReportExecution",
  ReportingReportSchedule = "reportingReportSchedule",
  ReturnRule = "returnRule",
  Role = "role",
  SalesChannel = "salesChannel",
  SegmentCustomerProfile = "segmentCustomerProfile",
  SegmentDefinition = "segmentDefinition",
  SegmentMembership = "segmentMembership",
  Session = "session",
  ShippingCarrier = "shippingCarrier",
  ShippingLabel = "shippingLabel",
  ShippingMethod = "shippingMethod",
  ShippingPackagingType = "shippingPackagingType",
  ShippingRate = "shippingRate",
  ShippingSurcharge = "shippingSurcharge",
  ShippingZone = "shippingZone",
  Store = "store",
  StoreCreditLedger = "storeCreditLedger",
  StoreCurrency = "storeCurrency",
  StoreCurrencySettings = "storeCurrencySettings",
  StoreDispatch = "storeDispatch",
  StoreDispatchItem = "storeDispatchItem",
  StoreHierarchy = "storeHierarchy",
  StorePickupLocation = "storePickupLocation",
  StoreSalesChannel = "storeSalesChannel",
  StoreSettings = "storeSettings",
  StoredPaymentMethod = "storedPaymentMethod",
  SubscriptionDunningAttempt = "subscriptionDunningAttempt",
  SubscriptionOrder = "subscriptionOrder",
  SubscriptionPause = "subscriptionPause",
  SubscriptionPlan = "subscriptionPlan",
  SubscriptionProduct = "subscriptionProduct",
  Supplier = "supplier",
  SupplierAddress = "supplierAddress",
  SupplierProduct = "supplierProduct",
  SupplierPurchaseOrder = "supplierPurchaseOrder",
  SupplierPurchaseOrderItem = "supplierPurchaseOrderItem",
  SupplierReceivingItem = "supplierReceivingItem",
  SupplierReceivingRecord = "supplierReceivingRecord",
  SupportAgent = "supportAgent",
  SupportAttachment = "supportAttachment",
  SupportFaqArticle = "supportFaqArticle",
  SupportFaqCategory = "supportFaqCategory",
  SupportMessage = "supportMessage",
  SupportPriceAlert = "supportPriceAlert",
  SupportTicket = "supportTicket",
  SystemConfiguration = "systemConfiguration",
  TaxCalculation = "taxCalculation",
  TaxCalculationApplied = "taxCalculationApplied",
  TaxCalculationLine = "taxCalculationLine",
  TaxCategory = "taxCategory",
  TaxNexus = "taxNexus",
  TaxProviderLog = "taxProviderLog",
  TaxRate = "taxRate",
  TaxReport = "taxReport",
  TaxRule = "taxRule",
  TaxSettings = "taxSettings",
  TaxVatRegistration = "taxVatRegistration",
  TaxVatValidationLog = "taxVatValidationLog",
  TaxZone = "taxZone",
  Theme = "theme",
  ThemeAssignment = "themeAssignment",
  ThemeOverride = "themeOverride",
  TrackingConfig = "trackingConfig",
  User = "user",
  WarehousePickPack = "warehousePickPack",
  WarehouseReceiving = "warehouseReceiving",
  WebhookDelivery = "webhookDelivery",
  WebhookEndpoint = "webhookEndpoint",
}

export type Tables = {
  "adminUser": AdminUser,
  "adminUserRole": AdminUserRole,
  "agenticCheckoutIdempotencyRecord": AgenticCheckoutIdempotencyRecord,
  "agenticCheckoutSession": AgenticCheckoutSession,
  "analyticsCustomerCohort": AnalyticsCustomerCohort,
  "analyticsProductPerformance": AnalyticsProductPerformance,
  "analyticsReportDashboard": AnalyticsReportDashboard,
  "analyticsReportEvent": AnalyticsReportEvent,
  "analyticsReportSnapshot": AnalyticsReportSnapshot,
  "analyticsSalesDaily": AnalyticsSalesDaily,
  "analyticsSearchQuery": AnalyticsSearchQuery,
  "assortmentCategoryManualOrder": AssortmentCategoryManualOrder,
  "assortmentCollection": AssortmentCollection,
  "assortmentCollectionMap": AssortmentCollectionMap,
  "assortmentCollectionPublication": AssortmentCollectionPublication,
  "assortmentMerchandisingRule": AssortmentMerchandisingRule,
  "assortmentStore": AssortmentStore,
  "assortmentStoreEntry": AssortmentStoreEntry,
  "auditLog": AuditLog,
  "automationExecutionLog": AutomationExecutionLog,
  "automationRule": AutomationRule,
  "b2bApprovalWorkflow": B2BApprovalWorkflow,
  "b2bCompany": B2BCompany,
  "b2bQuote": B2BQuote,
  "b2bUser": B2BUser,
  "backgroundJob": BackgroundJob,
  "basket": Basket,
  "basketAnalytics": BasketAnalytics,
  "basketDiscount": BasketDiscount,
  "basketHistory": BasketHistory,
  "basketItem": BasketItem,
  "basketMerge": BasketMerge,
  "checkoutSession": CheckoutSession,
  "compliancePolicyRule": CompliancePolicyRule,
  "contentBlock": ContentBlock,
  "contentBlockType": ContentBlockType,
  "contentCategorization": ContentCategorization,
  "contentCategory": ContentCategory,
  "contentMedia": ContentMedia,
  "contentMediaFolder": ContentMediaFolder,
  "contentMediaUsage": ContentMediaUsage,
  "contentNavigation": ContentNavigation,
  "contentNavigationItem": ContentNavigationItem,
  "contentPage": ContentPage,
  "contentPagePublication": ContentPagePublication,
  "contentPageTranslation": ContentPageTranslation,
  "contentPageVersion": ContentPageVersion,
  "contentRedirect": ContentRedirect,
  "contentTemplate": ContentTemplate,
  "contentType": ContentType,
  "country": Country,
  "currency": Currency,
  "currencyExchangeRate": CurrencyExchangeRate,
  "currencyRegion": CurrencyRegion,
  "customer": Customer,
  "customerAddress": CustomerAddress,
  "customerCurrencyPreference": CustomerCurrencyPreference,
  "customerGroup": CustomerGroup,
  "customerGroupMembership": CustomerGroupMembership,
  "customerPasswordReset": CustomerPasswordReset,
  "customerPrice": CustomerPrice,
  "customerPriceList": CustomerPriceList,
  "customerSubscription": CustomerSubscription,
  "customerTaxExemption": CustomerTaxExemption,
  "customerWishlist": CustomerWishlist,
  "customerWishlistItem": CustomerWishlistItem,
  "distributionWarehouse": DistributionWarehouse,
  "distributionWarehouseBin": DistributionWarehouseBin,
  "distributionWarehouseZone": DistributionWarehouseZone,
  "fraudBlacklist": FraudBlacklist,
  "fraudCheck": FraudCheck,
  "fraudRule": FraudRule,
  "fulfillment": Fulfillment,
  "fulfillmentItem": FulfillmentItem,
  "fulfillmentLocation": FulfillmentLocation,
  "fulfillmentPartner": FulfillmentPartner,
  "gdprCookieConsent": GdprCookieConsent,
  "gdprDataRequest": GdprDataRequest,
  "idempotencyKey": IdempotencyKey,
  "identityOidcProvider": IdentityOidcProvider,
  "identityRefreshTokens": IdentityRefreshTokens,
  "identityRolePolicy": IdentityRolePolicy,
  "identitySamlProvider": IdentitySamlProvider,
  "identityScimProvisioningRecord": IdentityScimProvisioningRecord,
  "identitySocialAccount": IdentitySocialAccount,
  "identityStoreUser": IdentityStoreUser,
  "identityTokenBlacklist": IdentityTokenBlacklist,
  "identityUserSession": IdentityUserSession,
  "importError": ImportError,
  "importJob": ImportJob,
  "importMapping": ImportMapping,
  "integration": Integration,
  "integrationCredential": IntegrationCredential,
  "integrationLog": IntegrationLog,
  "integrationSubscription": IntegrationSubscription,
  "inventoryAllocation": InventoryAllocation,
  "inventoryAllocationRule": InventoryAllocationRule,
  "inventoryLevel": InventoryLevel,
  "inventoryLocation": InventoryLocation,
  "inventoryPool": InventoryPool,
  "inventoryPoolLocation": InventoryPoolLocation,
  "inventoryReservation": InventoryReservation,
  "inventoryStockAlert": InventoryStockAlert,
  "inventoryStockReservation": InventoryStockReservation,
  "inventoryTransaction": InventoryTransaction,
  "inventoryTransactionType": InventoryTransactionType,
  "knexMigrations": KnexMigrations,
  "knexMigrations_lock": KnexMigrationsLock,
  "language": Language,
  "locale": Locale,
  "localizationCategoryTranslation": LocalizationCategoryTranslation,
  "loyaltyPoints": LoyaltyPoints,
  "loyaltyRedemption": LoyaltyRedemption,
  "loyaltyReward": LoyaltyReward,
  "loyaltyTier": LoyaltyTier,
  "loyaltyTransaction": LoyaltyTransaction,
  "market": Market,
  "marketplaceCommissionRule": MarketplaceCommissionRule,
  "marketplaceVendor": MarketplaceVendor,
  "marketplaceVendorPayout": MarketplaceVendorPayout,
  "media": Media,
  "membershipBenefit": MembershipBenefit,
  "membershipPayment": MembershipPayment,
  "membershipPlan": MembershipPlan,
  "membershipPlanBenefit": MembershipPlanBenefit,
  "membershipSubscription": MembershipSubscription,
  "notification": Notification,
  "notificationBatch": NotificationBatch,
  "notificationDeliveryLog": NotificationDeliveryLog,
  "notificationDevice": NotificationDevice,
  "notificationEventLog": NotificationEventLog,
  "notificationPreference": NotificationPreference,
  "notificationTemplate": NotificationTemplate,
  "notificationTemplateTranslation": NotificationTemplateTranslation,
  "notificationUnsubscribe": NotificationUnsubscribe,
  "notificationWebhook": NotificationWebhook,
  "order": Order,
  "orderAddress": OrderAddress,
  "orderDiscount": OrderDiscount,
  "orderFulfillment": OrderFulfillment,
  "orderFulfillmentHistory": OrderFulfillmentHistory,
  "orderFulfillmentPackage": OrderFulfillmentPackage,
  "orderItem": OrderItem,
  "orderNote": OrderNote,
  "orderPayment": OrderPayment,
  "orderPaymentHistory": OrderPaymentHistory,
  "orderPaymentRefund": OrderPaymentRefund,
  "orderReturn": OrderReturn,
  "orderReturnItem": OrderReturnItem,
  "orderShipping": OrderShipping,
  "orderShippingRate": OrderShippingRate,
  "orderStatusHistory": OrderStatusHistory,
  "orderTax": OrderTax,
  "organization": Organization,
  "organizationAddress": OrganizationAddress,
  "organizationPasswordReset": OrganizationPasswordReset,
  "organizationPaymentInfo": OrganizationPaymentInfo,
  "pagebuilderPageDraft": PagebuilderPageDraft,
  "paymentBalance": PaymentBalance,
  "paymentDispute": PaymentDispute,
  "paymentFee": PaymentFee,
  "paymentGateway": PaymentGateway,
  "paymentMethod": PaymentMethod,
  "paymentMethodConfig": PaymentMethodConfig,
  "paymentRefund": PaymentRefund,
  "paymentReport": PaymentReport,
  "paymentSettings": PaymentSettings,
  "paymentTerms": PaymentTerms,
  "paymentTransaction": PaymentTransaction,
  "paymentWebhook": PaymentWebhook,
  "platformEventOutbox": PlatformEventOutbox,
  "pricingPriceList": PricingPriceList,
  "pricingRule": PricingRule,
  "pricingRuleAdjustment": PricingRuleAdjustment,
  "pricingRuleCondition": PricingRuleCondition,
  "processedEvent": ProcessedEvent,
  "product": Product,
  "productAttribute": ProductAttribute,
  "productAttributeGroup": ProductAttributeGroup,
  "productAttributeOption": ProductAttributeOption,
  "productAttributeSet": ProductAttributeSet,
  "productAttributeSetMapping": ProductAttributeSetMapping,
  "productAttributeToGroup": ProductAttributeToGroup,
  "productAttributeValue": ProductAttributeValue,
  "productAttributeValueMap": ProductAttributeValueMap,
  "productBasePrice": ProductBasePrice,
  "productBrand": ProductBrand,
  "productBundle": ProductBundle,
  "productBundleItem": ProductBundleItem,
  "productCategory": ProductCategory,
  "productCategoryMap": ProductCategoryMap,
  "productCurrencyPrice": ProductCurrencyPrice,
  "productDownload": ProductDownload,
  "productImage": ProductImage,
  "productMedia": ProductMedia,
  "productQa": ProductQa,
  "productQaAnswer": ProductQaAnswer,
  "productRelated": ProductRelated,
  "productReview": ProductReview,
  "productReviewMedia": ProductReviewMedia,
  "productReviewVote": ProductReviewVote,
  "productSeo": ProductSeo,
  "productTag": ProductTag,
  "productTierPrice": ProductTierPrice,
  "productToCategory": ProductToCategory,
  "productTranslation": ProductTranslation,
  "productType": ProductType,
  "productVariant": ProductVariant,
  "promotion": Promotion,
  "promotionAction": PromotionAction,
  "promotionCart": PromotionCart,
  "promotionCategory": PromotionCategory,
  "promotionCoupon": PromotionCoupon,
  "promotionCouponUsage": PromotionCouponUsage,
  "promotionGiftCard": PromotionGiftCard,
  "promotionGiftCardTransaction": PromotionGiftCardTransaction,
  "promotionProductDiscount": PromotionProductDiscount,
  "promotionProductDiscountCustomerGroup": PromotionProductDiscountCustomerGroup,
  "promotionProductDiscountItem": PromotionProductDiscountItem,
  "promotionRule": PromotionRule,
  "promotionUsage": PromotionUsage,
  "recommendationCandidate": RecommendationCandidate,
  "recommendationCoPurchase": RecommendationCoPurchase,
  "recommendationCoView": RecommendationCoView,
  "recommendationExclusion": RecommendationExclusion,
  "recommendationPopular": RecommendationPopular,
  "recommendationProcessedOrder": RecommendationProcessedOrder,
  "recommendationProductStat": RecommendationProductStat,
  "recommendationRule": RecommendationRule,
  "recommendationTenantStat": RecommendationTenantStat,
  "reportingReportExecution": ReportingReportExecution,
  "reportingReportSchedule": ReportingReportSchedule,
  "returnRule": ReturnRule,
  "role": Role,
  "salesChannel": SalesChannel,
  "segmentCustomerProfile": SegmentCustomerProfile,
  "segmentDefinition": SegmentDefinition,
  "segmentMembership": SegmentMembership,
  "session": Session,
  "shippingCarrier": ShippingCarrier,
  "shippingLabel": ShippingLabel,
  "shippingMethod": ShippingMethod,
  "shippingPackagingType": ShippingPackagingType,
  "shippingRate": ShippingRate,
  "shippingSurcharge": ShippingSurcharge,
  "shippingZone": ShippingZone,
  "store": Store,
  "storeCreditLedger": StoreCreditLedger,
  "storeCurrency": StoreCurrency,
  "storeCurrencySettings": StoreCurrencySettings,
  "storeDispatch": StoreDispatch,
  "storeDispatchItem": StoreDispatchItem,
  "storeHierarchy": StoreHierarchy,
  "storePickupLocation": StorePickupLocation,
  "storeSalesChannel": StoreSalesChannel,
  "storeSettings": StoreSettings,
  "storedPaymentMethod": StoredPaymentMethod,
  "subscriptionDunningAttempt": SubscriptionDunningAttempt,
  "subscriptionOrder": SubscriptionOrder,
  "subscriptionPause": SubscriptionPause,
  "subscriptionPlan": SubscriptionPlan,
  "subscriptionProduct": SubscriptionProduct,
  "supplier": Supplier,
  "supplierAddress": SupplierAddress,
  "supplierProduct": SupplierProduct,
  "supplierPurchaseOrder": SupplierPurchaseOrder,
  "supplierPurchaseOrderItem": SupplierPurchaseOrderItem,
  "supplierReceivingItem": SupplierReceivingItem,
  "supplierReceivingRecord": SupplierReceivingRecord,
  "supportAgent": SupportAgent,
  "supportAttachment": SupportAttachment,
  "supportFaqArticle": SupportFaqArticle,
  "supportFaqCategory": SupportFaqCategory,
  "supportMessage": SupportMessage,
  "supportPriceAlert": SupportPriceAlert,
  "supportTicket": SupportTicket,
  "systemConfiguration": SystemConfiguration,
  "taxCalculation": TaxCalculation,
  "taxCalculationApplied": TaxCalculationApplied,
  "taxCalculationLine": TaxCalculationLine,
  "taxCategory": TaxCategory,
  "taxNexus": TaxNexus,
  "taxProviderLog": TaxProviderLog,
  "taxRate": TaxRate,
  "taxReport": TaxReport,
  "taxRule": TaxRule,
  "taxSettings": TaxSettings,
  "taxVatRegistration": TaxVatRegistration,
  "taxVatValidationLog": TaxVatValidationLog,
  "taxZone": TaxZone,
  "theme": Theme,
  "themeAssignment": ThemeAssignment,
  "themeOverride": ThemeOverride,
  "trackingConfig": TrackingConfig,
  "user": User,
  "warehousePickPack": WarehousePickPack,
  "warehouseReceiving": WarehouseReceiving,
  "webhookDelivery": WebhookDelivery,
  "webhookEndpoint": WebhookEndpoint,
};

export type AdminUser = {
  adminId: string;
  email: string;
  name: string;
  passwordHash: string;
  role: string;
  permissions: unknown[];
  status: string;
  lastLoginAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminUserRole = {
  userId: string;
  roleId: string;
  createdAt: Date;
};

export type AgenticCheckoutIdempotencyRecord = {
  agenticCheckoutIdempotencyRecordId: string;
  integrationId: string;
  key: string;
  requestHash: string;
  method: string;
  path: string;
  state: string;
  responseStatus: number | null;
  responseBody: unknown | null;
  createdAt: Date;
  expiresAt: Date;
};

export type AgenticCheckoutSession = {
  agenticCheckoutSessionId: string;
  integrationId: string;
  organizationId: string;
  storeId: string;
  basketId: string | null;
  checkoutId: string | null;
  orderId: string | null;
  status: string;
  buyer: unknown | null;
  fulfillmentDetails: unknown | null;
  attribution: unknown | null;
  metadata: unknown | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
};

export type AnalyticsCustomerCohort = {
  analyticsCustomerCohortId: string;
  organizationId: string | null;
  cohortMonth: Date;
  monthNumber: number;
  customersInCohort: number | null;
  activeCustomers: number | null;
  retentionRate: string | null;
  revenueCents: number | null;
  orders: number | null;
  averageOrderValueCents: number | null;
  lifetimeValueCents: number | null;
  repeatPurchasers: number | null;
  repeatPurchaseRate: string | null;
  averageOrdersPerCustomer: string | null;
  computedAt: Date | null;
  createdAt: Date | null;
};

export type AnalyticsProductPerformance = {
  analyticsProductPerformanceId: string;
  productId: string;
  productVariantId: string | null;
  date: Date;
  channel: string | null;
  salesChannelId: string | null;
  views: number | null;
  uniqueViews: number | null;
  detailViews: number | null;
  addToCarts: number | null;
  removeFromCarts: number | null;
  viewToCartRate: string | null;
  purchases: number | null;
  quantitySold: number | null;
  revenueCents: number | null;
  averagePriceCents: number | null;
  cartToOrderRate: string | null;
  returns: number | null;
  returnQuantity: number | null;
  returnRate: string | null;
  reviews: number | null;
  averageRating: string | null;
  stockAlerts: number | null;
  outOfStockViews: number | null;
  computedAt: Date | null;
  createdAt: Date | null;
};

export type AnalyticsReportDashboard = {
  analyticsReportDashboardId: string;
  organizationId: string | null;
  createdBy: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  isDefault: boolean | null;
  isShared: boolean | null;
  layout: unknown | null;
  widgets: unknown | null;
  filters: unknown | null;
  dateRange: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type AnalyticsReportEvent = {
  analyticsReportEventId: string;
  organizationId: string | null;
  eventType: string;
  eventCategory: string;
  eventAction: string;
  customerId: string | null;
  orderId: string | null;
  productId: string | null;
  basketId: string | null;
  sessionId: string | null;
  visitorId: string | null;
  channel: string | null;
  salesChannelId: string | null;
  eventData: unknown | null;
  eventValueCents: number | null;
  eventQuantity: number | null;
  currencyCode: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  deviceType: string | null;
  country: string | null;
  region: string | null;
  isProcessed: boolean | null;
  processedAt: Date | null;
  createdAt: Date | null;
};

export type AnalyticsReportSnapshot = {
  analyticsReportSnapshotId: string;
  organizationId: string | null;
  snapshotType: string;
  snapshotTime: Date;
  snapshotDate: Date;
  snapshotHour: number | null;
  totalOrders: number | null;
  pendingOrders: number | null;
  processingOrders: number | null;
  shippedOrders: number | null;
  deliveredOrders: number | null;
  cancelledOrders: number | null;
  refundedOrders: number | null;
  totalRevenueCents: number | null;
  pendingRevenueCents: number | null;
  refundedAmountCents: number | null;
  totalCustomers: number | null;
  activeCustomers: number | null;
  newCustomersToday: number | null;
  totalProducts: number | null;
  activeProducts: number | null;
  outOfStockProducts: number | null;
  lowStockProducts: number | null;
  totalInventoryValueCents: number | null;
  totalInventoryUnits: number | null;
  openTickets: number | null;
  pendingTickets: number | null;
  activeSubscriptions: number | null;
  monthlyRecurringRevenueCents: number | null;
  createdAt: Date | null;
};

export type AnalyticsSalesDaily = {
  analyticsSalesDailyId: string;
  organizationId: string | null;
  date: Date;
  channel: string | null;
  salesChannelId: string | null;
  currencyCode: string | null;
  orderCount: number | null;
  itemsSold: number | null;
  grossRevenueCents: number | null;
  discountTotalCents: number | null;
  refundTotalCents: number | null;
  netRevenueCents: number | null;
  taxTotalCents: number | null;
  shippingRevenueCents: number | null;
  averageOrderValueCents: number | null;
  newCustomers: number | null;
  returningCustomers: number | null;
  guestOrders: number | null;
  cartCreated: number | null;
  cartAbandoned: number | null;
  checkoutStarted: number | null;
  checkoutCompleted: number | null;
  conversionRate: string | null;
  paymentSuccessCount: number | null;
  paymentFailedCount: number | null;
  paymentSuccessRate: string | null;
  computedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type AnalyticsSearchQuery = {
  analyticsSearchQueryId: string;
  organizationId: string | null;
  query: string;
  queryNormalized: string | null;
  date: Date;
  searchCount: number | null;
  uniqueSearchers: number | null;
  resultCount: number | null;
  isZeroResult: boolean | null;
  clickCount: number | null;
  clickThroughRate: string | null;
  averageClickPosition: number | null;
  addToCartCount: number | null;
  purchaseCount: number | null;
  conversionRate: string | null;
  revenueCents: number | null;
  refinementCount: number | null;
  exitCount: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type AssortmentCategoryManualOrder = {
  assortmentCategoryManualOrderId: string;
  categoryId: string;
  productId: string;
  position: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AssortmentCollection = {
  assortmentCollectionId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  slug: string | null;
  description: string | null;
  isActive: boolean;
  isAutomated: boolean;
  isFeatured: boolean;
  imageUrl: string | null;
  bannerUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  conditions: unknown | null;
  sortOrder: string | null;
  publishAt: Date | null;
  unpublishAt: Date | null;
  deletedAt: Date | null;
  organizationId: string | null;
};

export type AssortmentCollectionMap = {
  assortmentCollectionMapId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  assortmentCollectionId: string;
  position: number;
  addedManually: boolean;
};

export type AssortmentCollectionPublication = {
  assortmentCollectionPublicationId: string;
  assortmentCollectionId: string;
  storeId: string | null;
  channelId: string | null;
  sortOrder: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AssortmentMerchandisingRule = {
  assortmentMerchandisingRuleId: string;
  ruleType: string;
  productId: string;
  position: number | null;
  searchTerm: string | null;
  categoryId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AssortmentStore = {
  storeId: string;
  createdAt: Date;
  updatedAt: Date;
  mode: 'all' | 'include' | 'exclude';
};

export type AssortmentStoreEntry = {
  assortmentStoreEntryId: string;
  createdAt: Date;
  storeId: string;
  channelId: string | null;
  targetType: 'product' | 'collection' | 'category';
  targetId: string;
  effect: 'include' | 'exclude';
  position: number;
  isHidden: boolean;
};

export type AuditLog = {
  auditLogId: string;
  createdAt: Date;
  actorId: string;
  actorType: string;
  actorEmail: string | null;
  actorName: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  resourceName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  correlationId: string | null;
  organizationId: string | null;
  storeId: string | null;
  metadata: unknown | null;
  previousHash: string;
  hash: string;
  category: 'authentication' | 'authorization' | 'dataAccess' | 'dataModification' | 'configuration' | 'payment' | 'compliance' | 'security' | null;
  outcome: 'success' | 'failure' | 'denied';
  severity: 'info' | 'warning' | 'critical';
  requestId: string | null;
  previousState: unknown | null;
  newState: unknown | null;
};

export type AutomationExecutionLog = {
  executionLogId: string;
  automationRuleId: string;
  triggerType: string;
  triggerEventId: string | null;
  correlationId: string | null;
  triggerData: unknown | null;
  conditionResults: unknown | null;
  actionResults: unknown | null;
  status: string;
  errorMessage: string | null;
  durationMs: number | null;
  startedAt: Date;
  completedAt: Date | null;
  organizationId: string | null;
};

export type AutomationRule = {
  automationRuleId: string;
  name: string;
  description: string | null;
  triggerType: string;
  triggerConfig: Record<string, unknown>;
  conditions: unknown[];
  conditionMatchMode: string;
  actions: unknown[];
  actionExecutionMode: string;
  isActive: boolean;
  priority: number;
  executionCount: number;
  successCount: number;
  failureCount: number;
  lastTriggeredAt: Date | null;
  lastExecutedAt: Date | null;
  organizationId: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type B2BApprovalWorkflow = {
  workflowId: string;
  companyId: string;
  organizationId: string;
  type: string;
  referenceId: string;
  referenceNumber: string;
  requestedBy: string;
  requestedByEmail: string;
  status: string;
  amountCents: number;
  currencyCode: string;
  steps: unknown[];
  currentStep: number;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
};

export type B2BCompany = {
  companyId: string;
  organizationId: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  status: string;
  paymentTerms: string;
  creditLimitCents: number | null;
  outstandingBalanceCents: number;
  billingAddress: unknown | null;
  shippingAddress: unknown | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type B2BQuote = {
  quoteId: string;
  companyId: string;
  organizationId: string;
  quoteNumber: string;
  status: string;
  requestedBy: string;
  lineItems: unknown[];
  subtotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  totalCents: number;
  currencyCode: string;
  notes: string | null;
  internalNotes: string | null;
  validUntil: Date;
  sentAt: Date | null;
  viewedAt: Date | null;
  acceptedAt: Date | null;
  rejectedAt: Date | null;
  convertedOrderId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type B2BUser = {
  userId: string;
  companyId: string;
  organizationId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  status: string;
  spendingLimits: Record<string, unknown>;
  department: string | null;
  costCenter: string | null;
  invitedAt: Date;
  activatedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type BackgroundJob = {
  jobId: string;
  createdAt: Date;
  updatedAt: Date;
  kind: string;
  payload: Record<string, unknown>;
  priority: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  attempts: number;
  lastError: string | null;
  scheduledAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
};

export type Basket = {
  basketId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string | null;
  sessionId: string | null;
  status: 'active' | 'merged' | 'converted' | 'abandoned' | 'completed';
  currencyCode: string;
  itemsCount: number;
  subTotalCents: number;
  taxAmountCents: number;
  discountAmountCents: number;
  shippingAmountCents: number;
  grandTotalCents: number;
  metadata: unknown | null;
  storeId: string | null;
  channelId: string | null;
  accountId: string | null;
  expiresAt: Date | null;
  convertedToOrderId: string | null;
  lastActivityAt: Date;
};

export type BasketAnalytics = {
  basketAnalyticsId: string;
  createdAt: Date;
  updatedAt: Date;
  basketId: string;
  customerId: string | null;
  sessionId: string | null;
  entryPoint: string | null;
  referralSource: string | null;
  deviceType: string | null;
  totalSessionTime: number | null;
  totalBasketInteractions: number | null;
  abandonmentReason: string | null;
  timeToFirstAddItem: number | null;
  timeToLastAddItem: number | null;
  itemsBrowsed: number | null;
  addToCartRate: string | null;
  conversionOutcome: 'purchased' | 'abandoned' | 'savedForLater' | 'expired' | null;
};

export type BasketDiscount = {
  basketDiscountId: string;
  createdAt: Date;
  updatedAt: Date;
  basketId: string;
  type: 'coupon' | 'promotion' | 'automatic' | 'loyalty' | 'referral' | 'system';
  code: string | null;
  description: string;
  value: string;
  isPercentage: boolean;
  targetType: 'cart' | 'item' | 'shipping';
  targetId: string | null;
  priority: number;
};

export type BasketHistory = {
  basketHistoryId: string;
  createdAt: Date;
  updatedAt: Date;
  basketId: string;
  eventType: 'created' | 'itemAdded' | 'itemRemoved' | 'itemUpdated' | 'merged' | 'discountApplied' | 'discountRemoved' | 'cleared' | 'abandoned' | 'converted' | 'expired' | 'restored';
  entityId: string | null;
  data: unknown;
  userId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
};

export type BasketItem = {
  basketItemId: string;
  createdAt: Date;
  updatedAt: Date;
  basketId: string;
  productId: string;
  productVariantId: string | null;
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  discountAmountCents: number;
  taxAmountCents: number;
  finalPriceCents: number;
  imageUrl: string | null;
  attributes: unknown | null;
  itemType: string;
  isGift: boolean;
  giftMessage: string | null;
  sellerId: string | null;
};

export type BasketMerge = {
  basketMergeId: string;
  createdAt: Date;
  updatedAt: Date;
  targetBasketId: string;
  sourceBasketId: string;
  mergeType: 'login' | 'manual' | 'system';
  itemsMerged: number;
  conflictStrategy: 'keepBoth' | 'useSource' | 'useTarget' | 'highestQuantity';
  mergedBy: string | null;
};

export type CheckoutSession = {
  checkoutSessionId: string;
  sessionId: string;
  basketId: string;
  customerId: string | null;
  storeId: string | null;
  channelId: string | null;
  marketId: string | null;
  localeCode: string | null;
  email: string;
  phoneNumber: string | null;
  status: 'active' | 'pending_payment' | 'processing' | 'completed' | 'abandoned' | 'expired' | 'failed';
  step: 'cart' | 'contact' | 'shipping' | 'billing' | 'payment' | 'review';
  shippingAddressId: string | null;
  billingAddressId: string | null;
  sameBillingAsShipping: boolean;
  selectedShippingMethodId: string | null;
  shippingCalculated: boolean;
  taxesCalculated: boolean;
  agreeToTerms: boolean;
  agreeToMarketing: boolean;
  notes: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  referrer: string | null;
  convertedToOrderId: string | null;
  expiresAt: Date | null;
  paymentIntentId: string | null;
  metadata: unknown | null;
  appliedPromotions: unknown[];
  promotionDiscountCents: number;
  createdAt: Date;
  updatedAt: Date;
  lastActivityAt: Date;
};

export type CompliancePolicyRule = {
  compliancePolicyRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string | null;
  policyCode: string;
  name: string;
  domain: 'compliance' | 'tax' | 'promotion' | 'returns' | 'marketplace' | 'privacy';
  version: string;
  effect: 'allow' | 'deny' | 'require_obligation';
  reasonCode: string;
  obligations: string[];
  conditions: unknown[];
  priority: number;
  isActive: boolean;
  effectiveFrom: Date | null;
  effectiveTo: Date | null;
};

export type ContentBlock = {
  contentBlockId: string;
  contentPageId: string;
  blockTypeId: string;
  title: string | null;
  area: string;
  sortOrder: number;
  content: Record<string, unknown>;
  settings: Record<string, unknown> | null;
  isVisible: boolean;
  cssClasses: string | null;
  conditions: unknown | null;
  parentBlockId: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentBlockType = {
  contentBlockTypeId: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  defaultConfig: unknown | null;
  schema: unknown | null;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentCategorization = {
  contentCategorizationId: string;
  createdAt: Date;
  updatedAt: Date;
  contentPageId: string;
  categoryId: string;
  isPrimary: boolean;
};

export type ContentCategory = {
  contentCategoryId: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string | null;
  featuredImage: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  sortOrder: number;
  isActive: boolean;
  path: string | null;
  depth: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ContentMedia = {
  contentMediaId: string;
  title: string;
  fileName: string;
  filePath: string;
  fileType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  altText: string | null;
  caption: string | null;
  description: string | null;
  contentMediaFolderId: string | null;
  url: string;
  thumbnailUrl: string | null;
  sortOrder: number;
  tags: string[] | null;
  isExternal: boolean;
  externalService: string | null;
  externalId: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentMediaFolder = {
  contentMediaFolderId: string;
  name: string;
  parentId: string | null;
  path: string | null;
  depth: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentMediaUsage = {
  contentMediaUsageId: string;
  mediaId: string;
  entityType: 'contentPage' | 'contentBlock' | 'product' | 'category' | 'organization' | 'blog';
  entityId: string;
  field: string | null;
  sortOrder: number | null;
  createdAt: Date;
};

export type ContentNavigation = {
  contentNavigationId: string;
  name: string;
  slug: string;
  description: string | null;
  location: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentNavigationItem = {
  contentNavigationItemId: string;
  navigationId: string;
  parentId: string | null;
  title: string;
  type: 'url' | 'page' | 'category' | 'product' | 'blog';
  url: string | null;
  contentPageId: string | null;
  targetId: string | null;
  targetSlug: string | null;
  icon: string | null;
  cssClasses: string | null;
  openInNewTab: boolean;
  isActive: boolean;
  sortOrder: number;
  conditions: unknown | null;
  depth: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ContentPage = {
  contentPageId: string;
  title: string;
  slug: string;
  contentTypeId: string;
  templateId: string | null;
  status: 'draft' | 'published' | 'scheduled' | 'archived';
  visibility: 'public' | 'private' | 'passwordProtected';
  accessPassword: string | null;
  summary: string | null;
  featuredImage: string | null;
  parentId: string | null;
  sortOrder: number | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  openGraphImage: string | null;
  canonicalUrl: string | null;
  noIndex: boolean | null;
  customFields: unknown | null;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  expiresAt: Date | null;
  isHomePage: boolean | null;
  path: string | null;
  depth: number | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  publishedBy: string | null;
};

export type ContentPagePublication = {
  contentPagePublicationId: string;
  contentPageId: string;
  storeId: string;
  channelId: string | null;
  locale: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ContentPageTranslation = {
  contentPageTranslationId: string;
  createdAt: Date;
  updatedAt: Date;
  contentPageId: string;
  localeId: string;
  title: string;
  slug: string | null;
  summary: string | null;
  content: unknown | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  openGraphTitle: string | null;
  openGraphDescription: string | null;
  featuredImage: string | null;
  isAutoTranslated: boolean;
  translationSource: string | null;
  isApproved: boolean;
  isPublished: boolean;
  publishedAt: Date | null;
};

export type ContentPageVersion = {
  contentPageVersionId: string;
  contentPageId: string;
  version: number;
  title: string;
  status: string;
  summary: string | null;
  content: unknown | null;
  customFields: unknown | null;
  comment: string | null;
  createdAt: Date;
  createdBy: string | null;
};

export type ContentRedirect = {
  contentRedirectId: string;
  sourceUrl: string;
  targetUrl: string;
  statusCode: '301' | '302' | '303' | '307' | '308';
  isRegex: boolean;
  isActive: boolean;
  hits: number;
  lastUsed: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentTemplate = {
  contentTemplateId: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnail: string | null;
  htmlStructure: string | null;
  cssStyles: string | null;
  jsScripts: string | null;
  areas: unknown | null;
  defaultBlocks: unknown | null;
  compatibleContentTypes: string[] | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type ContentType = {
  contentTypeId: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  allowedBlocks: string[] | null;
  defaultTemplate: string | null;
  requiredFields: unknown | null;
  metaFields: unknown | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type Country = {
  countryId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  numericCode: number | null;
  alpha3Code: string | null;
  defaultCurrencyId: string | null;
  isActive: boolean;
  flagIcon: string | null;
  region: string | null;
};

export type Currency = {
  currencyId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  symbol: string;
  decimalPlaces: number;
  decimalSeparator: string;
  thousandsSeparator: string;
  symbolPosition: 'before' | 'after';
  isActive: boolean;
  isDefault: boolean;
};

export type CurrencyExchangeRate = {
  currencyExchangeRateId: string;
  createdAt: Date;
  updatedAt: Date;
  sourceCurrencyId: string;
  targetCurrencyId: string;
  rate: string;
  inverseRate: string;
  provider: string;
  providerReference: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  isActive: boolean;
  lastUpdated: Date;
  updatedBy: string | null;
};

export type CurrencyRegion = {
  currencyRegionId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  currencyCode: string;
  countries: string[] | null;
  isActive: boolean;
};

export type Customer = {
  customerId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  email: string;
  firstName: string | null;
  lastName: string | null;
  password: string;
  phone: string | null;
  dateOfBirth: Date | null;
  gender: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  isVerified: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLoginAt: Date | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  preferredLocaleId: string | null;
  preferredCurrencyId: string | null;
  homeMarketId: string | null;
  timezone: string | null;
  referralSource: string | null;
  referralCode: string | null;
  referredBy: string | null;
  acceptsMarketing: boolean;
  marketingPreferences: unknown | null;
  tags: string[] | null;
  note: string | null;
  externalId: string | null;
  externalSource: string | null;
  taxExempt: boolean;
  taxExemptionCertificate: string | null;
  passwordResetToken: string | null;
  passwordResetExpires: Date | null;
  verificationToken: string | null;
  agreeToTerms: boolean;
};

export type CustomerAddress = {
  customerAddressId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  firstName: string | null;
  lastName: string | null;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  dependentLocality: string | null;
  sortingCode: string | null;
  addressLines: unknown | null;
  country: string;
  phone: string | null;
  email: string | null;
  isDefault: boolean;
  isDefaultBilling: boolean;
  isDefaultShipping: boolean;
  addressType: 'billing' | 'shipping' | 'both';
  isVerified: boolean;
  verifiedAt: Date | null;
  verificationData: unknown | null;
  additionalInfo: string | null;
  latitude: string | null;
  longitude: string | null;
  name: string | null;
};

export type CustomerCurrencyPreference = {
  customerCurrencyPreferenceId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  currencyId: string;
  automaticDetection: boolean;
};

export type CustomerGroup = {
  customerGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  code: string;
  isActive: boolean;
  isSystem: boolean;
  sortOrder: number;
  discountPercent: string | null;
  createdBy: string | null;
  deletedAt: Date | null;
};

export type CustomerGroupMembership = {
  customerGroupMembershipId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  customerGroupId: string;
  isActive: boolean;
  expiresAt: Date | null;
  addedBy: string | null;
  deletedAt: Date | null;
};

export type CustomerPasswordReset = {
  customerPasswordResetId: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  token: string;
  expiresAt: Date;
  isUsed: boolean;
};

export type CustomerPrice = {
  customerPriceId: string;
  createdAt: Date;
  updatedAt: Date;
  priceListId: string;
  productId: string;
  productVariantId: string | null;
  adjustmentType: 'percentage' | 'fixed';
  adjustmentValue: string;
  priority: number | null;
};

export type CustomerPriceList = {
  customerPriceListId: string;
  createdAt: Date;
  updatedAt: Date;
  priceListId: string;
  customerId: string | null;
  customerGroupId: string | null;
};

export type CustomerSubscription = {
  customerSubscriptionId: string;
  subscriptionNumber: string | null;
  customerId: string;
  storeId: string | null;
  salesChannelId: string | null;
  subscriptionPlanId: string;
  subscriptionProductId: string | null;
  productVariantId: string | null;
  status: string | null;
  quantity: number | null;
  unitPriceCents: number;
  discountAmountCents: number | null;
  taxAmountCents: number | null;
  totalPriceCents: number;
  currencyCode: string | null;
  billingInterval: string;
  billingIntervalCount: number | null;
  trialStartAt: Date | null;
  trialEndAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  nextBillingAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  cancelledBy: string | null;
  cancelAtPeriodEnd: boolean | null;
  pausedAt: Date | null;
  resumeAt: Date | null;
  pauseReason: string | null;
  pauseCount: number | null;
  skipCount: number | null;
  billingCycleCount: number | null;
  contractCyclesRemaining: number | null;
  shippingAddressId: string | null;
  billingAddressId: string | null;
  paymentMethodId: string | null;
  externalSubscriptionId: string | null;
  lifetimeValueCents: number | null;
  failedPaymentCount: number | null;
  lastPaymentAt: Date | null;
  lastPaymentFailedAt: Date | null;
  customizations: unknown | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type CustomerTaxExemption = {
  customerTaxExemptionId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  taxZoneId: string | null;
  type: 'business' | 'individual' | 'resale' | 'diplomatic' | 'nonprofit' | 'vatReverseCharge' | 'agricultural' | 'manufacturing' | 'government' | 'educational' | 'medical' | 'export';
  status: 'pending' | 'approved' | 'rejected';
  name: string;
  exemptionNumber: string;
  businessName: string | null;
  exemptionReason: string | null;
  documentUrl: string | null;
  startDate: Date;
  expiryDate: Date | null;
  isVerified: boolean;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  notes: string | null;
  applicableTaxCategoryIds: unknown | null;
  minOrderAmountCents: number | null;
  maxOrderAmountCents: number | null;
  exemptionPercent: string;
};

export type CustomerWishlist = {
  customerWishlistId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  wishlistName: string;
  wishlistDescription: string | null;
  isPublic: boolean;
  shareToken: string | null;
};

export type CustomerWishlistItem = {
  customerWishlistItemId: string;
  createdAt: Date;
  updatedAt: Date;
  customerWishlistId: string;
  productId: string;
  productVariantId: string | null;
  quantity: number;
  note: string | null;
  priority: number | null;
  additionalData: unknown | null;
};

export type DistributionWarehouse = {
  distributionWarehouseId: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  isFulfillmentCenter: boolean;
  isReturnCenter: boolean;
  isVirtual: boolean;
  organizationId: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: string | null;
  longitude: string | null;
  email: string | null;
  phone: string | null;
  contactName: string | null;
  timezone: string;
  cutoffTime: string | null;
  processingTime: number | null;
  operatingHours: unknown | null;
  capabilities: unknown | null;
  shippingMethods: string[] | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  storeId: string | null;
};

export type DistributionWarehouseBin = {
  distributionWarehouseBinId: string;
  distributionWarehouseId: string;
  locationCode: string;
  isActive: boolean;
  binType: 'storage' | 'picking' | 'receiving' | 'packing' | 'shipping' | 'returns' | 'damaged' | 'inspection';
  height: string | null;
  width: string | null;
  depth: string | null;
  maxVolume: string | null;
  maxWeight: string | null;
  isPickable: boolean;
  isReceivable: boolean;
  isMixed: boolean;
  priority: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DistributionWarehouseZone = {
  distributionWarehouseZoneId: string;
  distributionWarehouseId: string;
  name: string;
  code: string;
  description: string | null;
  zoneType: 'storage' | 'picking' | 'receiving' | 'packing' | 'shipping' | 'returns' | 'cold_storage' | 'hazardous' | 'secure';
  isActive: boolean;
  sortOrder: number | null;
  metadata: unknown | null;
  createdAt: Date;
  updatedAt: Date;
};

export type FraudBlacklist = {
  fraudBlacklistId: string;
  type: string;
  value: string;
  reason: string | null;
  source: string | null;
  relatedOrderId: string | null;
  relatedCustomerId: string | null;
  isActive: boolean | null;
  expiresAt: Date | null;
  addedBy: string | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type FraudCheck = {
  fraudCheckId: string;
  orderId: string | null;
  customerId: string | null;
  checkType: string;
  status: string | null;
  riskScore: number | null;
  riskLevel: string | null;
  triggeredRules: unknown | null;
  signals: unknown | null;
  deviceFingerprint: unknown | null;
  ipAddress: string | null;
  ipCountry: string | null;
  ipCity: string | null;
  ipIsProxy: boolean | null;
  ipIsVpn: boolean | null;
  ipIsTor: boolean | null;
  billingCountry: string | null;
  shippingCountry: string | null;
  addressMismatch: boolean | null;
  highRiskCountry: boolean | null;
  previousOrders: number | null;
  previousChargebacks: number | null;
  orderAmountCents: number | null;
  currencyCode: string | null;
  isFirstOrder: boolean | null;
  isGuestCheckout: boolean | null;
  paymentMethod: string | null;
  cardBin: string | null;
  cardCountry: string | null;
  cardBinMismatch: boolean | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewDecision: string | null;
  reviewNotes: string | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type FraudRule = {
  fraudRuleId: string;
  name: string;
  description: string | null;
  ruleType: string;
  entityType: string | null;
  conditions: unknown;
  action: string | null;
  riskScore: number | null;
  priority: number | null;
  isActive: boolean | null;
  triggerCount: number | null;
  lastTriggeredAt: Date | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type Fulfillment = {
  fulfillmentId: string;
  orderId: string;
  orderNumber: string | null;
  sourceType: string;
  sourceId: string;
  organizationId: string | null;
  supplierId: string | null;
  storeId: string | null;
  channelId: string | null;
  status: string;
  carrierId: string | null;
  carrierName: string | null;
  shippingMethodId: string | null;
  shippingMethodName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shipFromAddress: unknown;
  shipToAddress: unknown;
  fulfillmentPartnerId: string | null;
  weightGrams: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  shippingCostCents: number | null;
  insuranceCostCents: number | null;
  notes: string | null;
  internalNotes: string | null;
  assignedAt: Date | null;
  pickingStartedAt: Date | null;
  pickedAt: Date | null;
  packingStartedAt: Date | null;
  packedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type FulfillmentItem = {
  fulfillmentItemId: string;
  fulfillmentId: string;
  orderItemId: string;
  productId: string;
  variantId: string | null;
  sku: string;
  name: string;
  quantityOrdered: number;
  quantityFulfilled: number | null;
  quantityPicked: number | null;
  quantityPacked: number | null;
  warehouseLocation: string | null;
  binLocation: string | null;
  serialNumbers: unknown | null;
  lotNumbers: unknown | null;
  isPicked: boolean | null;
  isPacked: boolean | null;
  pickedAt: Date | null;
  packedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type FulfillmentLocation = {
  fulfillmentLocationId: string;
  organizationId: string;
  type: string;
  name: string;
  code: string | null;
  addressId: string | null;
  timezone: string | null;
  sellerId: string | null;
  isActive: boolean | null;
  capabilities: Record<string, unknown> | null;
  operatingHours: Record<string, unknown> | null;
  latitude: string | null;
  longitude: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type FulfillmentPartner = {
  fulfillmentPartnerId: string;
  name: string;
  code: string;
  type: string | null;
  apiConfig: unknown | null;
  address: unknown | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type GdprCookieConsent = {
  gdprCookieConsentId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string | null;
  sessionId: string | null;
  browserFingerprint: string | null;
  necessary: boolean;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  thirdParty: boolean;
  ipAddress: string | null;
  userAgent: string | null;
  country: string | null;
  region: string | null;
  consentBannerVersion: string | null;
  consentMethod: string | null;
  consentedAt: Date;
  expiresAt: Date | null;
  linkedAt: Date | null;
};

export type GdprDataRequest = {
  gdprDataRequestId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  requestType: 'export' | 'deletion' | 'rectification' | 'restriction' | 'access' | 'objection';
  status: 'pending' | 'processing' | 'completed' | 'rejected' | 'cancelled' | 'failed';
  reason: string | null;
  requestedData: unknown | null;
  downloadUrl: string | null;
  downloadExpiresAt: Date | null;
  downloadFormat: string | null;
  processedAt: Date | null;
  processedBy: string | null;
  adminNotes: string | null;
  rejectionReason: string | null;
  identityVerified: boolean | null;
  verificationMethod: string | null;
  verifiedAt: Date | null;
  deadlineAt: Date | null;
  extensionRequested: boolean | null;
  extensionReason: string | null;
  extendedDeadlineAt: Date | null;
  ipAddress: string | null;
  userAgent: string | null;
};

export type IdempotencyKey = {
  idempotencyKeyId: string;
  scope: string;
  key: string;
  requestHash: string;
  method: string;
  path: string;
  state: string;
  responseStatus: number | null;
  responseBody: unknown | null;
  createdAt: Date;
  expiresAt: Date;
};

export type IdentityOidcProvider = {
  providerId: string;
  organizationId: string;
  name: string;
  issuerUrl: string;
  clientId: string;
  clientSecret: string;
  scopes: unknown[];
  redirectUri: string;
  usePkce: boolean | null;
  claimMapping: Record<string, unknown>;
  isActive: boolean | null;
  useDiscovery: boolean | null;
  authorizationEndpoint: string | null;
  tokenEndpoint: string | null;
  userinfoEndpoint: string | null;
  jwksUri: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type IdentityRefreshTokens = {
  authRefreshTokenId: string;
  createdAt: Date;
  updatedAt: Date;
  token: string;
  userType: string;
  userId: string;
  isRevoked: boolean;
  expiresAt: Date;
  lastUsedAt: Date | null;
  userAgent: string | null;
  ipAddress: string | null;
};

export type IdentityRolePolicy = {
  rolePolicyId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string | null;
  storeId: string | null;
  roleName: string;
  description: string | null;
  permissions: unknown[];
  isSystem: boolean;
  isActive: boolean;
};

export type IdentitySamlProvider = {
  providerId: string;
  organizationId: string;
  name: string;
  entityId: string;
  ssoUrl: string;
  sloUrl: string | null;
  certificate: string;
  spEntityId: string;
  acsUrl: string;
  binding: string | null;
  nameIdFormat: string | null;
  signAuthnRequest: boolean | null;
  spPrivateKey: string | null;
  spCertificate: string | null;
  attributeMapping: Record<string, unknown>;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type IdentityScimProvisioningRecord = {
  recordId: string;
  organizationId: string;
  userId: string;
  userType: string;
  scimUserId: string;
  externalId: string | null;
  source: string;
  providerId: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type IdentitySocialAccount = {
  socialAccountId: string;
  userId: string;
  userType: string;
  provider: string;
  providerUserId: string;
  providerEmail: string | null;
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  tokenExpiresAt: Date | null;
  scopes: string | null;
  isActive: boolean;
  isPrimary: boolean;
  providerData: unknown | null;
  lastUsedAt: Date | null;
  lastLoginIp: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type IdentityStoreUser = {
  userStoreId: string;
  userId: string;
  storeId: string;
  role: string;
  isPrimary: boolean;
  isActive: boolean;
  permissions: unknown[];
  createdAt: Date;
  updatedAt: Date;
};

export type IdentityTokenBlacklist = {
  authTokenBlacklistId: string;
  createdAt: Date;
  updatedAt: Date;
  token: string;
  userType: string;
  userId: string;
  expiresAt: Date;
  invalidatedAt: Date;
  reason: string | null;
};

export type IdentityUserSession = {
  sessionId: string;
  userId: string;
  userType: string;
  email: string;
  name: string | null;
  role: string | null;
  organizationId: string | null;
  companyId: string | null;
  storeId: string | null;
  storeRole: string | null;
  storeIds: unknown[];
  permissions: unknown[] | null;
  expiresAt: Date;
  createdAt: Date | null;
  lastActivityAt: Date | null;
  userAgent: string | null;
  ipAddress: string | null;
};

export type ImportError = {
  importErrorId: string;
  createdAt: Date;
  importJobId: string;
  entityType: string;
  sourceId: string | null;
  severity: 'error' | 'warning' | 'info';
  message: string;
  stackTrace: string | null;
  rawData: unknown | null;
  resolvedAt: Date | null;
};

export type ImportJob = {
  importJobId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  jobType: string;
  source: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused';
  sourceStoreUrl: string | null;
  sourceApiKey: string | null;
  sourceConfig: unknown | null;
  stats: Record<string, unknown>;
  startedAt: Date | null;
  completedAt: Date | null;
  errorMessage: string | null;
  dryRun: boolean;
  autoActivate: boolean;
  metadata: unknown | null;
};

export type ImportMapping = {
  importMappingId: string;
  createdAt: Date;
  updatedAt: Date;
  importJobId: string;
  entityType: string;
  sourceId: string;
  platformId: string;
  sourceData: unknown | null;
  metadata: unknown | null;
};

export type Integration = {
  integrationId: string;
  organizationId: string;
  name: string;
  provider: string;
  status: string;
  description: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
  lastSyncAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type IntegrationCredential = {
  credentialId: string;
  integrationId: string;
  type: string;
  label: string;
  encryptedData: string;
  iv: string;
  authTag: string;
  expiresAt: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type IntegrationLog = {
  logId: string;
  integrationId: string;
  subscriptionId: string | null;
  eventType: string;
  targetAction: string;
  status: string;
  requestPayload: unknown | null;
  responseStatus: number | null;
  responseBody: string | null;
  errorMessage: string | null;
  durationMs: number | null;
  createdAt: Date;
};

export type IntegrationSubscription = {
  subscriptionId: string;
  integrationId: string;
  eventType: string;
  targetAction: string;
  description: string | null;
  payloadMapping: Record<string, unknown>;
  headers: unknown | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type InventoryAllocation = {
  inventoryAllocationId: string;
  inventoryPoolId: string | null;
  productId: string;
  variantId: string | null;
  orderId: string | null;
  basketId: string | null;
  sourceLocationId: string;
  quantity: number;
  status: string | null;
  expiresAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type InventoryAllocationRule = {
  inventoryAllocationRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  scope: 'global' | 'pool' | 'product' | 'category';
  poolId: string | null;
  categoryId: string | null;
  productId: string | null;
  allocationStrategy: 'fifo' | 'lifo' | 'nearest' | 'even_split' | 'priority';
  reservationPolicy: 'immediate' | 'deferred';
  lowStockThreshold: number | null;
  oversellBuffer: number | null;
  allowBackorder: boolean;
  allowOversell: boolean;
  maxAllocationPerOrder: number | null;
  conditions: unknown | null;
  priority: number;
  isActive: boolean;
};

export type InventoryLevel = {
  inventoryLevelId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  distributionWarehouseId: string;
  isTracked: boolean;
  isBackorderable: boolean;
  isPurchasableOutOfStock: boolean;
  availableQuantity: number;
  onHandQuantity: number;
  allocatedQuantity: number;
  reservedQuantity: number;
  minStockLevel: number | null;
  maxStockLevel: number | null;
  reorderQuantity: number | null;
  reorderStatus: 'none' | 'pending' | 'ordered' | 'received' | null;
  reorderDate: Date | null;
  stockStatus: 'inStock' | 'outOfStock' | 'lowStock' | 'backOrder' | 'preOrder';
  binLocation: string | null;
  lowStockNotificationSent: boolean;
  metricWeight: string | null;
  serialNumberTracking: boolean;
  lotNumberTracking: boolean;
  expiryDateTracking: boolean;
  lastCountedAt: Date | null;
  updatedBy: string | null;
  safetyStockQty: number | null;
  inboundQty: number | null;
  locationId: string | null;
};

export type InventoryLocation = {
  inventoryLocationId: string;
  createdAt: Date;
  updatedAt: Date;
  distributionWarehouseId: string;
  distributionWarehouseBinId: string | null;
  storeId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  minimumStockLevel: number | null;
  maximumStockLevel: number | null;
  lotNumber: string | null;
  serialNumber: string | null;
  expiryDate: Date | null;
  receivedDate: Date | null;
  status: 'available' | 'reserved' | 'damaged' | 'quarantine' | 'expired' | 'pending';
  lastCountDate: Date | null;
};

export type InventoryPool = {
  inventoryPoolId: string;
  name: string;
  ownerType: string;
  ownerId: string;
  poolType: string;
  allocationStrategy: string | null;
  reservationPolicy: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type InventoryPoolLocation = {
  inventoryPoolLocationId: string;
  inventoryPoolId: string;
  locationType: string;
  locationId: string;
  priority: number | null;
  allocationPercentage: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
};

export type InventoryReservation = {
  inventoryReservationId: string;
  inventoryItemId: string;
  productId: string;
  variantId: string | null;
  sku: string | null;
  orderId: string | null;
  orderItemId: string | null;
  basketId: string | null;
  locationId: string | null;
  quantity: number;
  status: string | null;
  expiresAt: Date | null;
  releasedReason: string | null;
  releasedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type InventoryStockAlert = {
  stockAlertId: string;
  customerId: string | null;
  email: string | null;
  phone: string | null;
  productId: string;
  productVariantId: string | null;
  productName: string | null;
  variantName: string | null;
  sku: string | null;
  status: string | null;
  desiredQuantity: number | null;
  stockThreshold: number | null;
  notifyOnAnyStock: boolean | null;
  notificationChannel: string | null;
  notifiedAt: Date | null;
  notificationCount: number | null;
  lastNotifiedAt: Date | null;
  purchasedAt: Date | null;
  purchaseOrderId: string | null;
  expiresAt: Date | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type InventoryStockReservation = {
  stockReservationId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  distributionWarehouseId: string;
  quantity: number;
  reservationType: 'cart' | 'order' | 'pending' | 'custom';
  referenceId: string | null;
  referenceType: string | null;
  expiresAt: Date | null;
  createdBy: string | null;
};

export type InventoryTransaction = {
  inventoryTransactionId: string;
  createdAt: Date;
  updatedAt: Date;
  typeId: string;
  distributionWarehouseId: string;
  distributionWarehouseBinId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  quantity: number;
  previousQuantity: number | null;
  newQuantity: number | null;
  referenceType: string | null;
  referenceId: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  expiryDate: Date | null;
  notes: string | null;
  status: 'pending' | 'completed' | 'cancelled' | 'rejected';
  reason: string | null;
};

export type InventoryTransactionType = {
  inventoryTransactionTypeId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  description: string | null;
  affectsAvailable: boolean;
  direction: 'in' | 'out' | 'transfer' | 'adjust';
  requiresApproval: boolean;
  requiresDocumentation: boolean;
};

export type KnexMigrations = {
  id: number;
  name: string | null;
  batch: number | null;
  migration_time: Date | null;
};

export type KnexMigrationsLock = {
  index: number;
  is_locked: number | null;
};

export type Language = {
  languageId: string;
  code: string;
  name: string;
  nativeName: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Locale = {
  localeId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  nativeName: string | null;
  language: string;
  countryCode: string | null;
  isActive: boolean;
  isDefault: boolean;
  textDirection: 'ltr' | 'rtl';
  dateFormat: string;
  timeFormat: string;
  timeZone: string;
  defaultCurrencyId: string | null;
  numberFormat: Record<string, unknown> | null;
  fallbackLocaleId: string | null;
  flagIcon: string | null;
};

export type LocalizationCategoryTranslation = {
  categoryTranslationId: string;
  createdAt: Date;
  updatedAt: Date;
  productCategoryId: string;
  localeId: string;
  name: string;
  slug: string | null;
  description: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  isAutoTranslated: boolean;
  translationSource: string | null;
  isApproved: boolean;
};

export type LoyaltyPoints = {
  loyaltyPointsId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  tierId: string;
  currentPoints: number;
  lifetimePoints: number;
  lastActivity: Date;
  expiryDate: Date | null;
};

export type LoyaltyRedemption = {
  redemptionId: string;
  customerId: string;
  rewardId: string;
  orderId: string | null;
  pointsSpent: number;
  status: string | null;
  couponCode: string | null;
  redeemedAt: Date;
  expiresAt: Date | null;
  usedAt: Date | null;
  metadata: Record<string, unknown> | null;
};

export type LoyaltyReward = {
  rewardId: string;
  programId: string | null;
  name: string;
  description: string | null;
  type: string;
  pointsCost: number;
  value: string | null;
  valueType: string | null;
  productId: string | null;
  categoryId: string | null;
  minOrderValueCents: number | null;
  maxUsagePerCustomer: number | null;
  totalQuantity: number | null;
  remainingQuantity: number | null;
  redemptionExpiryDays: number | null;
  validFrom: Date | null;
  validTo: Date | null;
  isActive: boolean | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type LoyaltyTier = {
  tierId: string;
  programId: string | null;
  name: string;
  description: string | null;
  level: number;
  pointsThreshold: number;
  purchasesThreshold: number | null;
  pointsMultiplier: string | null;
  benefits: unknown[] | null;
  iconUrl: string | null;
  color: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type LoyaltyTransaction = {
  loyaltyTransactionId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  orderId: string | null;
  action: 'credit' | 'debit';
  points: number;
  description: string | null;
  referenceId: string | null;
};

export type Market = {
  marketId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  storeId: string | null;
  code: string;
  name: string;
  status: 'draft' | 'ready' | 'active' | 'disabled';
  version: number;
  countryCodes: string[];
  defaultCurrencyCode: string;
  supportedCurrencyCodes: string[];
  defaultLocaleCode: string;
  supportedLocaleCodes: string[];
  catalogAssortmentId: string | null;
  defaultPriceListId: string | null;
  contractingEntityId: string | null;
  taxDisplayMode: 'inclusive_tax' | 'exclusive_tax';
  allowDynamicFxConversion: boolean;
  capabilities: Record<string, unknown>;
  allowedPaymentMethods: string[];
  allowedFulfillmentMethods: string[];
  hostnamePatterns: string[];
  metadata: Record<string, unknown> | null;
  deletedAt: Date | null;
};

export type MarketplaceCommissionRule = {
  ruleId: string;
  organizationId: string;
  name: string;
  type: string;
  scope: string;
  rate: string;
  fixedAmountCents: number | null;
  tiers: unknown | null;
  categoryId: string | null;
  vendorId: string | null;
  productId: string | null;
  priority: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MarketplaceVendor = {
  vendorId: string;
  organizationId: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  email: string;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  description: string | null;
  status: string;
  tier: string;
  commissionRate: string;
  address: unknown | null;
  bankInfo: unknown | null;
  stats: Record<string, unknown>;
  approvedAt: Date | null;
  suspendedAt: Date | null;
  terminatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MarketplaceVendorPayout = {
  payoutId: string;
  vendorId: string;
  organizationId: string;
  payoutNumber: string;
  status: string;
  method: string;
  periodStart: Date;
  periodEnd: Date;
  lineItems: unknown[];
  grossAmountCents: number;
  commissionAmountCents: number;
  netAmountCents: number;
  currencyCode: string;
  transactionRef: string | null;
  failureReason: string | null;
  processedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Media = {
  mediaId: string;
  createdAt: Date;
  updatedAt: Date;
  originalName: string;
  mimeType: string;
  size: number;
  originalUrl: string;
  processedFiles: unknown[] | null;
  thumbnailUrl: string | null;
  altText: string | null;
  title: string | null;
  description: string | null;
  tags: string[] | null;
  metadata: Record<string, unknown> | null;
};

export type MembershipBenefit = {
  membershipBenefitId: string;
  name: string;
  code: string;
  description: string | null;
  shortDescription: string | null;
  isActive: boolean;
  priority: number | null;
  benefitType: 'discount' | 'freeShipping' | 'contentAccess' | 'prioritySupport' | 'rewardPoints' | 'gift' | 'earlyAccess' | 'custom';
  valueType: 'fixed' | 'percentage' | 'boolean' | 'text' | 'json';
  value: unknown | null;
  icon: string | null;
  rules: unknown | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
};

export type MembershipPayment = {
  membershipPaymentId: string;
  createdAt: Date;
  updatedAt: Date;
  subscriptionId: string;
  customerId: string;
  amountCents: number;
  currencyCode: string;
  paymentDate: Date;
  status: 'pending' | 'completed' | 'failed' | 'refunded' | 'partiallyRefunded';
  paymentType: 'subscription' | 'setupFee' | 'manual' | 'refund';
  paymentMethod: string | null;
  transactionId: string | null;
  billingPeriodStart: Date | null;
  billingPeriodEnd: Date | null;
  notes: string | null;
};

export type MembershipPlan = {
  membershipPlanId: string;
  name: string;
  code: string;
  description: string | null;
  shortDescription: string | null;
  isActive: boolean;
  isPublic: boolean;
  isDefault: boolean;
  priority: number | null;
  level: number | null;
  trialDays: number | null;
  priceCents: number;
  salePriceCents: number | null;
  setupFeeCents: number | null;
  currencyCode: string;
  billingCycle: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'biannual' | 'annual' | 'lifetime';
  billingPeriod: number | null;
  maxMembers: number | null;
  autoRenew: boolean;
  duration: number | null;
  gracePeriodsAllowed: number | null;
  gracePeriodDays: number | null;
  membershipImage: string | null;
  publicDetails: unknown | null;
  privateMeta: unknown | null;
  visibilityRules: unknown | null;
  availabilityRules: unknown | null;
  customFields: unknown | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
};

export type MembershipPlanBenefit = {
  membershipPlanBenefitId: string;
  planId: string;
  benefitId: string;
  isActive: boolean;
  priority: number | null;
  valueOverride: unknown | null;
  rulesOverride: unknown | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MembershipSubscription = {
  membershipSubscriptionId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  membershipPlanId: string;
  status: 'active' | 'cancelled' | 'expired' | 'paused' | 'trial' | 'pending' | 'pastDue';
  membershipNumber: string | null;
  startDate: Date;
  endDate: Date | null;
  trialEndDate: Date | null;
  nextBillingDate: Date | null;
  lastBillingDate: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  isAutoRenew: boolean;
  priceOverrideCents: number | null;
  billingCycleOverride: string | null;
  paymentMethodId: string | null;
  notes: string | null;
  createdBy: string | null;
};

export type Notification = {
  notificationId: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  userType: 'customer' | 'organization' | 'admin';
  type: string;
  title: string;
  content: string;
  channel: 'email' | 'sms' | 'push' | 'in_app';
  isRead: boolean;
  readAt: Date | null;
  sentAt: Date | null;
  deliveredAt: Date | null;
  expiresAt: Date | null;
  actionUrl: string | null;
  actionLabel: string | null;
  imageUrl: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent' | null;
  category: string | null;
  data: unknown | null;
  metadata: unknown | null;
  deletedAt: Date | null;
};

export type NotificationBatch = {
  notificationBatchId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  type: 'orderStatus' | 'promotion' | 'accountAlert';
  templateId: string | null;
  channel: 'email' | 'sms' | 'inApp' | 'push';
  status: 'draft' | 'scheduled' | 'inProgress' | 'completed' | 'cancelled' | 'failed';
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  targetCount: number | null;
  sentCount: number | null;
  deliveredCount: number | null;
  failedCount: number | null;
  targetAudience: unknown | null;
  contentData: unknown | null;
  sendingSettings: unknown | null;
  testRecipients: unknown | null;
  createdBy: string | null;
};

export type NotificationDeliveryLog = {
  notificationDeliveryLogId: string;
  createdAt: Date;
  notificationId: string | null;
  userId: string;
  userType: 'customer' | 'organization' | 'admin';
  type: 'orderStatus' | 'promotion' | 'accountAlert';
  channel: 'email' | 'sms' | 'in_app' | 'push';
  recipient: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'bounced' | 'blocked';
  statusDetails: string | null;
  sentAt: Date | null;
  deliveredAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
  provider: string | null;
  providerMessageId: string | null;
  providerResponse: unknown | null;
  retryCount: number | null;
};

export type NotificationDevice = {
  notificationDeviceId: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  userType: 'customer' | 'organization' | 'admin';
  deviceToken: string;
  deviceType: 'ios' | 'android' | 'web' | 'desktop' | 'other';
  deviceName: string | null;
  deviceModel: string | null;
  appVersion: string | null;
  osVersion: string | null;
  isActive: boolean;
  lastUsedAt: Date;
};

export type NotificationEventLog = {
  notificationEventLogId: string;
  createdAt: Date;
  notificationId: string | null;
  deliveryLogId: string | null;
  userId: string | null;
  userType: string | null;
  eventType: 'open' | 'click' | 'bounce' | 'complaint' | 'unsubscribe' | 'block' | 'dropped' | 'impression' | 'deferred';
  eventData: unknown | null;
  userAgent: string | null;
  ipAddress: string | null;
  deviceInfo: unknown | null;
};

export type NotificationPreference = {
  notificationPreferenceId: string;
  updatedAt: Date;
  userId: string;
  userType: 'customer' | 'organization' | 'admin';
  type: string;
  channelPreferences: Record<string, unknown>;
  isEnabled: boolean;
  schedulePreferences: unknown | null;
  metadata: unknown | null;
};

export type NotificationTemplate = {
  notificationTemplateId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  description: string | null;
  type: string;
  supportedChannels: unknown;
  defaultChannel: 'email' | 'sms' | 'push' | 'in_app';
  subject: string | null;
  htmlTemplate: string | null;
  textTemplate: string | null;
  pushTemplate: string | null;
  smsTemplate: string | null;
  parameters: unknown | null;
  isActive: boolean;
  categoryCode: string | null;
  previewData: unknown | null;
  createdBy: string | null;
};

export type NotificationTemplateTranslation = {
  notificationTemplateTranslationId: string;
  createdAt: Date;
  updatedAt: Date;
  notificationTemplateId: string;
  localeId: string;
  subject: string | null;
  preheader: string | null;
  htmlTemplate: string | null;
  textTemplate: string | null;
  smsTemplate: string | null;
  pushTitle: string | null;
  pushBody: string | null;
  inAppTitle: string | null;
  inAppBody: string | null;
  isAutoTranslated: boolean;
  translationSource: string | null;
  isApproved: boolean;
  isActive: boolean;
  previewData: unknown | null;
};

export type NotificationUnsubscribe = {
  notificationUnsubscribeId: string;
  createdAt: Date;
  userId: string | null;
  email: string | null;
  phone: string | null;
  token: string;
  category: string | null;
  reason: string | null;
  isGlobal: boolean;
};

export type NotificationWebhook = {
  notificationWebhookId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  url: string;
  secret: string | null;
  events: unknown;
  format: 'json' | 'form' | 'xml';
  headers: unknown | null;
  isActive: boolean;
  failureCount: number | null;
  lastSuccess: Date | null;
  lastFailure: Date | null;
  lastFailureReason: string | null;
};

export type Order = {
  orderId: string;
  createdAt: Date;
  updatedAt: Date;
  orderNumber: string;
  customerId: string | null;
  basketId: string | null;
  storeId: string | null;
  channelId: string | null;
  createdByUserId: string | null;
  orderSource: string;
  status: 'pending' | 'processing' | 'onHold' | 'completed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'failed' | 'paymentPending' | 'paymentFailed' | 'backordered';
  paymentStatus: 'pending' | 'authorized' | 'paid' | 'partiallyPaid' | 'partiallyRefunded' | 'refunded' | 'failed' | 'voided' | 'requiresAction';
  fulfillmentStatus: 'unfulfilled' | 'partiallyFulfilled' | 'fulfilled' | 'partiallyShipped' | 'shipped' | 'delivered' | 'restocked' | 'failed' | 'canceled' | 'cancelled' | 'pendingPickup' | 'pickedUp' | 'returned';
  currencyCode: string;
  localeCode: string | null;
  marketId: string | null;
  contractingEntityId: string | null;
  catalogCurrencyCode: string | null;
  displayedCurrencyCode: string | null;
  settlementCurrencyCode: string | null;
  accountingCurrencyCode: string | null;
  exchangeRateSnapshot: unknown | null;
  versionSnapshot: Record<string, unknown>;
  decisionLog: unknown[];
  subtotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  shippingTotalCents: number;
  handlingFeeCents: number;
  totalAmountCents: number;
  totalItems: number;
  totalQuantity: number;
  taxExempt: boolean;
  orderDate: Date;
  completedAt: Date | null;
  cancelledAt: Date | null;
  returnedAt: Date | null;
  shippingAddressId: string | null;
  billingAddressId: string | null;
  shippingAddress: unknown | null;
  billingAddress: unknown | null;
  customerEmail: string;
  customerPhone: string | null;
  customerName: string | null;
  customerNotes: string | null;
  adminNotes: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  referralSource: string | null;
  estimatedDeliveryDate: Date | null;
  hasGiftWrapping: boolean;
  giftMessage: string | null;
  isGift: boolean;
  isSubscriptionOrder: boolean;
  parentOrderId: string | null;
  accountId: string | null;
  organizationId: string | null;
  purchaseOrderNumber: string | null;
  tags: string[] | null;
  metadata: Record<string, unknown> | null;
  deletedAt: Date | null;
};

export type OrderAddress = {
  orderAddressId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  customerAddressId: string | null;
  addressType: 'billing' | 'shipping';
  firstName: string;
  lastName: string;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  dependentLocality: string | null;
  sortingCode: string | null;
  addressLines: unknown | null;
  country: string;
  phoneNumber: string | null;
  email: string | null;
  isDefault: boolean;
  validatedAt: Date | null;
  additionalInfo: string | null;
};

export type OrderDiscount = {
  orderDiscountId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  orderItemId: string | null;
  code: string | null;
  name: string;
  description: string | null;
  type: 'percentage' | 'fixedAmount' | 'freeShipping' | 'buyXGetY' | 'giftCard';
  value: string;
  discountAmountCents: number;
  promotionId: string | null;
  ruleId: string | null;
  policyVersion: string | null;
  decisionInputs: Record<string, unknown>;
};

export type OrderFulfillment = {
  orderFulfillmentId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  fulfillmentNumber: string;
  type: 'shipping' | 'pickup' | 'digital' | 'service';
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'failed' | 'cancelled';
  trackingNumber: string | null;
  trackingUrl: string | null;
  carrierCode: string | null;
  carrierName: string | null;
  shippingMethod: string | null;
  shippingAddressId: string | null;
  weight: string | null;
  weightUnit: string | null;
  dimensions: unknown | null;
  packageCount: number | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  estimatedDeliveryDate: Date | null;
  notes: string | null;
  fulfilledBy: string | null;
};

export type OrderFulfillmentHistory = {
  orderFulfillmentHistoryId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  fulfillmentStatus: 'unfulfilled' | 'partiallyFulfilled' | 'fulfilled' | 'partiallyShipped' | 'shipped' | 'delivered' | 'restocked' | 'failed' | 'cancelled' | 'pendingPickup' | 'pickedUp' | 'returned';
  notes: string | null;
};

export type OrderFulfillmentPackage = {
  orderFulfillmentPackageId: string;
  createdAt: Date;
  updatedAt: Date;
  orderFulfillmentId: string;
  packageNumber: string;
  trackingNumber: string | null;
  weight: string | null;
  dimensions: unknown | null;
  packageType: string | null;
  shippingLabelUrl: string | null;
  commercialInvoiceUrl: string | null;
  customsInfo: unknown | null;
};

export type OrderItem = {
  orderItemId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  productId: string | null;
  productVariantId: string | null;
  basketItemId: string | null;
  sku: string;
  name: string;
  description: string | null;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number | null;
  discountedUnitPriceCents: number;
  lineTotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  taxRate: string | null;
  taxExempt: boolean;
  options: unknown | null;
  attributes: unknown | null;
  fulfillmentStatus: 'unfulfilled' | 'partiallyFulfilled' | 'fulfilled' | 'shipped' | 'delivered' | 'cancelled' | 'returned' | 'pendingPickup' | 'pickedUp';
  giftWrapped: boolean;
  giftMessage: string | null;
  weight: string | null;
  dimensions: unknown | null;
  isDigital: boolean;
  downloadLink: string | null;
  downloadExpiryDate: Date | null;
  downloadLimit: number | null;
  subscriptionInfo: unknown | null;
  metadata: unknown | null;
  sellerId: string | null;
};

export type OrderNote = {
  orderNoteId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  content: string;
  isCustomerVisible: boolean;
  createdBy: string | null;
  deletedAt: Date | null;
};

export type OrderPayment = {
  orderPaymentId: string;
  orderId: string;
  paymentMethodId: string | null;
  type: 'creditCard' | 'debitCard' | 'paypal' | 'applePay' | 'googlePay' | 'bankTransfer' | 'crypto' | 'giftCard' | 'storeCredit';
  provider: string;
  amountCents: number;
  currencyCode: string;
  status: 'pending' | 'authorized' | 'captured' | 'refunded' | 'partiallyRefunded' | 'voided' | 'failed';
  transactionId: string | null;
  authorizationCode: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  maskedNumber: string | null;
  cardType: string | null;
  gatewayResponse: unknown | null;
  refundedAmountCents: number;
  capturedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type OrderPaymentHistory = {
  orderPaymentHistoryId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  paymentStatus: 'pending' | 'authorized' | 'paid' | 'partiallyPaid' | 'partiallyRefunded' | 'refunded' | 'failed' | 'voided' | 'requiresAction';
  transactionId: string | null;
  notes: string | null;
};

export type OrderPaymentRefund = {
  orderPaymentRefundId: string;
  orderPaymentId: string;
  amountCents: number;
  reason: string | null;
  notes: string | null;
  transactionId: string | null;
  status: 'pending' | 'completed' | 'failed';
  gatewayResponse: unknown | null;
  refundedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type OrderReturn = {
  orderReturnId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  returnNumber: string;
  customerId: string | null;
  status: 'requested' | 'approved' | 'denied' | 'inTransit' | 'received' | 'inspected' | 'completed' | 'cancelled';
  returnType: 'refund' | 'exchange' | 'storeCredit' | 'repair';
  requestedAt: Date;
  approvedAt: Date | null;
  receivedAt: Date | null;
  completedAt: Date | null;
  rmaNumber: string | null;
  paymentRefundId: string | null;
  returnShippingPaid: boolean;
  returnShippingAmountCents: number | null;
  returnShippingLabel: string | null;
  returnCarrier: 'ups' | 'fedex' | 'dhl' | 'usps' | 'custom';
  returnTrackingNumber: string | null;
  returnTrackingUrl: string | null;
  returnReason: string | null;
  returnInstructions: string | null;
  customerNotes: string | null;
  adminNotes: string | null;
  requiresInspection: boolean;
  inspectionPassedItems: unknown | null;
  inspectionFailedItems: unknown | null;
};

export type OrderReturnItem = {
  orderReturnItemId: string;
  orderReturnId: string;
  orderItemId: string;
  quantity: number;
  returnReason: 'productNotAsDescribed' | 'wrongProduct' | 'damaged' | 'expired' | 'other';
  returnReasonDetail: string | null;
  condition: 'new' | 'likeNew' | 'used' | 'damaged' | 'unsellable';
  restockItem: boolean;
  refundAmountCents: number | null;
  exchangeProductId: string | null;
  exchangeVariantId: string | null;
  notes: string | null;
  inspectionNotes: string | null;
  createdAt: Date;
  warrantyClaimId: string | null;
  warrantyStatus: 'none' | 'claimed' | 'approved' | 'denied' | 'expired' | null;
  warrantyExpiresAt: Date | null;
};

export type OrderShipping = {
  orderShippingId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  shippingMethod: string;
  carrier: string | null;
  service: string | null;
  amountCents: number;
  taxAmountCents: number | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDeliveryDate: Date | null;
};

export type OrderShippingRate = {
  orderShippingRateId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  carrier: 'ups' | 'usps' | 'fedex' | 'dhl' | 'custom';
  serviceLevel: string;
  serviceName: string;
  rateCents: number;
  estimatedDays: number | null;
  estimatedDeliveryDate: Date | null;
  currencyCode: string;
  isSelected: boolean;
  carrierAccountId: string | null;
  shipmentId: string | null;
  rateData: unknown | null;
};

export type OrderStatusHistory = {
  orderStatusHistoryId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  status: 'pending' | 'processing' | 'onHold' | 'completed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'failed' | 'paymentPending' | 'paymentFailed' | 'backordered';
  previousStatus: 'pending' | 'processing' | 'onHold' | 'completed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'failed' | 'paymentPending' | 'paymentFailed' | 'backordered';
  notes: string | null;
  createdBy: string | null;
};

export type OrderTax = {
  orderTaxId: string;
  createdAt: Date;
  updatedAt: Date;
  orderId: string;
  orderItemId: string | null;
  taxType: string;
  name: string;
  rate: string;
  amountCents: number;
  jurisdiction: string | null;
  taxProvider: string | null;
  providerTaxId: string | null;
  isIncludedInPrice: boolean;
  taxRuleId: string | null;
  taxRegime: string | null;
  policyVersion: string | null;
  decisionInputs: Record<string, unknown>;
};

export type Organization = {
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  slug: string;
  description: string | null;
  email: string;
  phone: string | null;
  password: string;
  website: string | null;
  logo: string | null;
  bannerImage: string | null;
  status: 'pending' | 'active' | 'suspended' | 'inactive' | 'rejected';
  verificationStatus: 'unverified' | 'inProgress' | 'verified' | 'rejected';
  verifiedAt: Date | null;
  verifiedBy: string | null;
  verificationNotes: string | null;
  businessType: 'individual' | 'soleProprietorship' | 'partnership' | 'llc' | 'corporation' | 'nonProfit' | null;
  yearEstablished: number | null;
  employeeCount: number | null;
  taxIdNumber: string | null;
  legalName: string | null;
  vatNumber: string | null;
  vatVerified: boolean | null;
  vatVerifiedAt: Date | null;
  vatVerificationSource: string | null;
  ossRegistered: boolean | null;
  ossRegistrationCountry: string | null;
  iossRegistered: boolean | null;
  iossNumber: string | null;
  eoriNumber: string | null;
  ukVatNumber: string | null;
  reverseChargeEligible: boolean | null;
  defaultTaxCountry: string | null;
  socialLinks: unknown | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  commissionRate: string | null;
  commissionType: 'percentage' | 'flat' | 'tiered' | null;
  commissionTiers: unknown | null;
  minimumPayoutAmountCents: number | null;
  payoutSchedule: 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | null;
  autoApproveProducts: boolean;
  autoApproveReviews: boolean;
  sellerRating: string | null;
  featuredOrganization: boolean;
  storePolicies: unknown | null;
  notificationPreferences: unknown | null;
  allowedCategories: string[] | null;
  notes: string | null;
  customFields: unknown | null;
  lastLoginAt: Date | null;
  emailVerified: boolean;
  createdBy: string | null;
  updatedBy: string | null;
  type: string | null;
  commissionPlanId: string | null;
  deletedAt: Date | null;
  settings: Record<string, unknown> | null;
  parentOrganizationId: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  timezone: string | null;
  defaultCurrency: string | null;
  defaultLocale: string | null;
  metadata: Record<string, unknown> | null;
  isActive: boolean | null;
};

export type OrganizationAddress = {
  organizationAddressId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  addressType: 'billing' | 'shipping' | 'business' | 'warehouse' | 'returns';
  isDefault: boolean;
  firstName: string | null;
  lastName: string | null;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
  email: string | null;
  isVerified: boolean;
  verifiedAt: Date | null;
  latitude: string | null;
  longitude: string | null;
  notes: string | null;
};

export type OrganizationPasswordReset = {
  organizationPasswordResetId: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  token: string;
  expiresAt: Date;
  isUsed: boolean;
};

export type OrganizationPaymentInfo = {
  organizationPaymentInfoId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  paymentType: 'bankAccount' | 'paypal' | 'stripe' | 'venmo' | 'other';
  isDefault: boolean;
  accountHolderName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  routingNumber: string | null;
  accountType: string | null;
  paypalEmail: string | null;
  providerId: string | null;
  providerData: unknown | null;
  currencyCode: string;
  isVerified: boolean;
  verifiedAt: Date | null;
  lastPayoutDate: Date | null;
  notes: string | null;
  createdBy: string | null;
};

export type PagebuilderPageDraft = {
  draftId: string;
  pageId: string | null;
  storeId: string | null;
  organizationId: string;
  themeId: string | null;
  title: string;
  slug: string;
  pageType: string;
  status: string;
  blocks: unknown[];
  version: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentBalance = {
  paymentBalanceId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  availableAmountCents: number;
  pendingAmountCents: number;
  reservedAmountCents: number;
  totalVolumeCents: number;
  currencyCode: string;
  lastPayoutDate: Date | null;
  nextPayoutDate: Date | null;
  nextPayoutAmountCents: number | null;
};

export type PaymentDispute = {
  paymentDisputeId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  orderPaymentId: string | null;
  orderId: string | null;
  customerId: string | null;
  amountCents: number;
  currencyCode: string;
  reason: string;
  status: 'pending' | 'underReview' | 'won' | 'lost' | 'withdrawn';
  evidenceDetails: unknown | null;
  evidenceSubmittedAt: Date | null;
  evidenceDueBy: Date | null;
  gatewayDisputeId: string | null;
  resolvedAt: Date | null;
};

export type PaymentFee = {
  paymentFeeId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  type: 'transaction' | 'subscription' | 'dispute' | 'refund' | 'chargeback' | 'payout' | 'platform' | 'other';
  amountCents: number;
  currencyCode: string;
  description: string | null;
  orderPaymentId: string | null;
  orderId: string | null;
  appliedAt: Date;
};

export type PaymentGateway = {
  paymentGatewayId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  name: string;
  provider: string;
  isActive: boolean;
  isDefault: boolean;
  isTestMode: boolean;
  apiKey: string | null;
  apiSecret: string | null;
  publicKey: string | null;
  webhookSecret: string | null;
  apiEndpoint: string | null;
  supportedPaymentMethods: 'creditCard' | 'debitCard' | 'giftCard' | 'storeCredit' | 'other';
  supportedCurrencies: string[] | null;
  processingFees: unknown | null;
  checkoutSettings: unknown | null;
  metadata: unknown | null;
  deletedAt: Date | null;
};

export type PaymentMethod = {
  paymentMethodId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  type: 'creditCard' | 'debitCard' | 'paypal' | 'applePay' | 'googlePay' | 'bankTransfer';
  provider: string;
  token: string | null;
  gatewayCustomerId: string | null;
  gatewayPaymentMethodId: string | null;
  maskedNumber: string | null;
  cardType: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  cardholderName: string | null;
  isDefault: boolean;
  billingAddressId: string | null;
};

export type PaymentMethodConfig = {
  paymentMethodConfigId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  paymentMethod: 'creditCard' | 'debitCard' | 'giftCard' | 'storeCredit' | 'other';
  isEnabled: boolean;
  displayName: string | null;
  description: string | null;
  processingFeeCents: number | null;
  minimumAmountCents: number | null;
  maximumAmountCents: number | null;
  displayOrder: number;
  icon: string | null;
  supportedCurrencies: string[];
  countries: string[] | null;
  gatewayId: string | null;
  configuration: unknown | null;
  metadata: unknown | null;
  deletedAt: Date | null;
};

export type PaymentRefund = {
  paymentRefundId: string;
  createdAt: Date;
  updatedAt: Date;
  orderPaymentId: string;
  orderId: string;
  transactionId: string | null;
  amountCents: number;
  currencyCode: string;
  reason: string | null;
  status: string;
  refundId: string | null;
  paymentTransactionId: string | null;
  externalRefundId: string | null;
  gatewayResponse: unknown | null;
  errorCode: string | null;
  errorMessage: string | null;
  processedAt: Date | null;
  metadata: unknown | null;
};

export type PaymentReport = {
  paymentReportId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  name: string;
  type: 'transaction' | 'payout' | 'fee' | 'settlement' | 'summary' | 'tax' | 'custom';
  format: 'csv' | 'pdf' | 'json' | 'xlsx';
  parameters: unknown | null;
  dateRange: unknown;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  fileUrl: string | null;
  size: number | null;
  errorMessage: string | null;
  notifyEmail: string | null;
  createdBy: string | null;
  generatedAt: Date | null;
  downloadedAt: Date | null;
  completedAt: Date | null;
  expiresAt: Date | null;
};

export type PaymentSettings = {
  paymentSettingsId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  capturePaymentsAutomatically: boolean;
  authorizationValidityPeriod: number;
  cardVaultingEnabled: boolean;
  allowGuestCheckout: boolean;
  requireBillingAddress: boolean;
  requireCvv: boolean;
  requirePostalCodeVerification: boolean;
  threeDSecureSettings: unknown | null;
  fraudDetectionSettings: unknown | null;
  receiptSettings: unknown | null;
  paymentFormCustomization: unknown | null;
  autoRefundOnCancel: boolean;
  paymentAttemptLimit: number;
};

export type PaymentTerms = {
  paymentTermsId: string;
  organizationId: string;
  name: string;
  code: string;
  days: number;
  discountPercentage: string | null;
  discountDays: number | null;
  isDefault: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type PaymentTransaction = {
  paymentTransactionId: string;
  createdAt: Date;
  updatedAt: Date;
  orderPaymentId: string;
  orderId: string;
  type: 'authorization' | 'capture' | 'sale' | 'refund' | 'void' | 'verification';
  amountCents: number;
  currencyCode: string;
  settlementCurrencyCode: string | null;
  settlementAmountCents: number | null;
  accountingCurrencyCode: string | null;
  accountingAmountCents: number | null;
  fxRate: string | null;
  status: string;
  transactionId: string | null;
  authorizationCode: string | null;
  responseCode: string | null;
  responseMessage: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  gatewayResponse: unknown | null;
  customerId: string | null;
  paymentMethodId: string | null;
  paymentGatewayId: string | null;
  externalTransactionId: string | null;
  paymentMethodDetails: unknown | null;
  refundedAmountCents: number | null;
  metadata: unknown | null;
  customerIp: string | null;
  authorizedAt: Date | null;
  capturedAt: Date | null;
  deletedAt: Date | null;
};

export type PaymentWebhook = {
  paymentWebhookId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string | null;
  gatewayId: string | null;
  provider: 'stripe' | 'square' | 'paypal' | 'manual' | 'other';
  externalId: string | null;
  eventType: string;
  payload: unknown;
  headers: unknown | null;
  ipAddress: string | null;
  processedAt: Date | null;
  status: 'pending' | 'processed' | 'failed' | 'ignored';
  error: string | null;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
};

export type PlatformEventOutbox = {
  eventOutboxId: string;
  createdAt: Date;
  updatedAt: Date;
  eventType: string;
  payload: unknown;
  correlationId: string | null;
  source: string | null;
  status: 'pending' | 'processing' | 'processed' | 'dead_letter';
  attempts: number;
  maxAttempts: number;
  nextRetryAt: Date;
  processedAt: Date | null;
  lastError: string | null;
  lockedBy: string | null;
  lockedAt: Date | null;
  traceparent: string | null;
  tracestate: string | null;
};

export type PricingPriceList = {
  priceListId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  priority: number | null;
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  organizationId: string | null;
  type: string | null;
};

export type PricingRule = {
  pricingRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  ruleType: 'percentage' | 'fixed';
  scope: 'global' | 'product' | 'category' | 'customer' | 'customer_group';
  productIds: string[] | null;
  categoryIds: string[] | null;
  customerIds: string[] | null;
  customerGroupIds: string[] | null;
  minimumQuantity: number | null;
  maximumQuantity: number | null;
  minimumOrderAmountCents: number | null;
  startDate: Date | null;
  endDate: Date | null;
  priority: number | null;
  isActive: boolean;
  metadata: unknown | null;
  currencyCode: string | null;
  regionCode: string | null;
};

export type PricingRuleAdjustment = {
  ruleAdjustmentId: string;
  pricingRuleId: string;
  type: 'percentage' | 'fixed';
  value: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PricingRuleCondition = {
  ruleConditionId: string;
  createdAt: Date;
  updatedAt: Date;
  pricingRuleId: string;
  type: string;
  parameters: unknown;
};

export type ProcessedEvent = {
  processedEventId: string;
  eventId: string;
  handlerName: string;
  processedAt: Date;
};

export type Product = {
  productId: string;
  createdAt: Date;
  updatedAt: Date;
  sku: string;
  name: string;
  slug: string;
  description: string | null;
  type: 'simple' | 'configurable' | 'grouped' | 'virtual' | 'downloadable' | 'bundle' | 'subscription';
  status: 'draft' | 'active' | 'inactive' | 'archived' | 'discontinued';
  visibility: 'visible' | 'not_visible' | 'catalog' | 'search';
  taxClass: string | null;
  isTaxable: boolean;
  isInventoryManaged: boolean;
  minOrderQuantity: number | null;
  maxOrderQuantity: number | null;
  orderIncrementQuantity: number | null;
  weight: string | null;
  weightUnit: string | null;
  length: string | null;
  width: string | null;
  height: string | null;
  dimensionUnit: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  hsCode: string | null;
  countryOfOrigin: string | null;
  isFeatured: boolean;
  isNew: boolean;
  isBestseller: boolean;
  warningThreshold: number | null;
  preorderEnabled: boolean;
  preorderReleaseDate: Date | null;
  preorderAllowance: number | null;
  averageRating: string | null;
  reviewCount: number | null;
  customFields: unknown | null;
  seoData: unknown | null;
  relatedProducts: string[] | null;
  crossSellProducts: string[] | null;
  upSellProducts: string[] | null;
  shortDescription: string | null;
  metaKeywords: string | null;
  isVirtual: boolean;
  isDownloadable: boolean;
  isSubscription: boolean;
  primaryImageId: string | null;
  publishedAt: Date | null;
  deletedAt: Date | null;
  userId: string | null;
  organizationId: string | null;
  returnPolicy: string | null;
  warranty: string | null;
  externalId: string | null;
  hasVariants: boolean;
  variantAttributes: unknown | null;
  storeId: string | null;
  productTypeId: string | null;
  approvalStatus: string | null;
  platformVisible: boolean | null;
  createdBy: string | null;
  updatedBy: string | null;
  brandId: string | null;
};

export type ProductAttribute = {
  productAttributeId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  groupId: string | null;
  type: 'text' | 'number' | 'select' | 'checkbox' | 'radio' | 'date' | 'datetime' | 'time' | 'file' | 'image' | 'video' | 'document';
  inputType: 'text' | 'number' | 'select' | 'checkbox' | 'radio' | 'date' | 'datetime' | 'time' | 'file' | 'image' | 'video' | 'document' | null;
  isRequired: boolean;
  isUnique: boolean;
  isSystem: boolean;
  isSearchable: boolean;
  isFilterable: boolean;
  isComparable: boolean;
  isVisibleOnFront: boolean;
  isUsedInProductListing: boolean;
  useForVariants: boolean;
  useForConfigurations: boolean;
  position: number;
  defaultValue: string | null;
  validationRules: unknown | null;
  options: unknown | null;
  organizationId: string | null;
  isGlobal: boolean;
};

export type ProductAttributeGroup = {
  productAttributeGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  position: number;
  isVisible: boolean;
  isComparable: boolean;
  organizationId: string | null;
  isGlobal: boolean;
};

export type ProductAttributeOption = {
  productAttributeOptionId: string;
  attributeId: string;
  value: string;
  label: string;
  position: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductAttributeSet = {
  productAttributeSetId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  productTypeId: string | null;
  isActive: boolean;
  organizationId: string | null;
  isGlobal: boolean;
};

export type ProductAttributeSetMapping = {
  productAttributeSetMappingId: string;
  createdAt: Date;
  updatedAt: Date;
  attributeSetId: string;
  attributeId: string;
  position: number;
  isRequired: boolean;
  defaultValue: string | null;
};

export type ProductAttributeToGroup = {
  productAttributeToGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  attributeId: string;
  groupId: string;
  position: number | null;
};

export type ProductAttributeValue = {
  productAttributeValueId: string;
  createdAt: Date;
  updatedAt: Date;
  attributeId: string;
  value: string;
  displayValue: string | null;
  position: number | null;
  isDefault: boolean;
};

export type ProductAttributeValueMap = {
  productAttributeValueMapId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  attributeId: string;
  value: string | null;
  valueText: string | null;
  valueNumeric: string | null;
  valueBoolean: boolean | null;
  valueJson: unknown | null;
  valueDate: Date | null;
  isSystem: boolean;
  language: string | null;
};

export type ProductBasePrice = {
  productBasePriceId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  currencyCode: string;
  priceCents: number;
  salePriceCents: number | null;
  compareAtPriceCents: number | null;
  costPriceCents: number | null;
  taxRate: string | null;
};

export type ProductBrand = {
  brandId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  website: string | null;
  countryOfOrigin: string | null;
  status: 'active' | 'inactive' | 'archived';
  metadata: unknown | null;
  externalId: string | null;
};

export type ProductBundle = {
  productBundleId: string;
  productId: string;
  name: string;
  slug: string | null;
  description: string | null;
  bundleType: string | null;
  pricingType: string | null;
  fixedPriceCents: number | null;
  discountPercent: string | null;
  discountAmountCents: number | null;
  minPriceCents: number | null;
  maxPriceCents: number | null;
  currencyCode: string | null;
  minItems: number | null;
  maxItems: number | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  requireAllItems: boolean | null;
  allowDuplicates: boolean | null;
  showSavings: boolean | null;
  savingsAmountCents: number | null;
  savingsPercent: string | null;
  imageUrl: string | null;
  sortOrder: number | null;
  isActive: boolean | null;
  startDate: Date | null;
  endDate: Date | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type ProductBundleItem = {
  bundleItemId: string;
  productBundleId: string;
  productId: string;
  productVariantId: string | null;
  slotName: string | null;
  quantity: number | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  isRequired: boolean | null;
  isDefault: boolean | null;
  priceAdjustmentCents: number | null;
  discountPercent: string | null;
  sortOrder: number | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type ProductCategory = {
  productCategoryId: string;
  name: string;
  slug: string | null;
  description: string | null;
  parentId: string | null;
  path: string | null;
  depth: number;
  position: number;
  isActive: boolean;
  isFeatured: boolean;
  imageUrl: string | null;
  bannerUrl: string | null;
  iconUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  includeInMenu: boolean;
  productCount: number;
  organizationId: string | null;
  isGlobal: boolean;
  customLayout: string | null;
  displaySettings: unknown | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductCategoryMap = {
  productCategoryMapId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productCategoryId: string;
  position: number;
  isPrimary: boolean;
};

export type ProductCurrencyPrice = {
  productCurrencyPriceId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  currencyId: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  isManual: boolean;
  updatedBy: string | null;
};

export type ProductDownload = {
  productDownloadId: string;
  productId: string;
  productVariantId: string | null;
  name: string;
  fileUrl: string;
  filePath: string | null;
  fileSize: number | null;
  mimeType: string | null;
  maxDownloads: number | null;
  daysValid: number | null;
  isActive: boolean;
  sampleUrl: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductImage = {
  productImageId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  url: string;
  alt: string | null;
  title: string | null;
  position: number;
  width: number | null;
  height: number | null;
  size: number | null;
  type: string | null;
  isPrimary: boolean;
  isVisible: boolean;
};

export type ProductMedia = {
  productMediaId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  type: 'image' | 'video' | 'document' | '3d_model' | 'audio';
  url: string;
  filename: string | null;
  filesize: number | null;
  mimeType: string | null;
  altText: string | null;
  title: string | null;
  sortOrder: number;
  isPrimary: boolean;
  width: number | null;
  height: number | null;
  duration: number | null;
};

export type ProductQa = {
  productQaId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  customerId: string | null;
  question: string;
  askerName: string | null;
  askerEmail: string | null;
  status: 'pending' | 'answered' | 'closed';
  isAnonymous: boolean;
  helpfulCount: number;
  viewCount: number;
};

export type ProductQaAnswer = {
  productQaAnswerId: string;
  createdAt: Date;
  updatedAt: Date;
  questionId: string;
  answer: string;
  customerId: string | null;
  responderName: string | null;
  isVerified: boolean;
  helpfulCount: number;
  unhelpfulCount: number;
  status: 'pending' | 'answered' | 'unanswered';
};

export type ProductRelated = {
  productRelatedId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  relatedProductId: string;
  type: 'related' | 'accessory' | 'bundle' | 'cross_sell' | 'up_sell' | 'grouped';
  position: number;
  isAutomated: boolean;
};

export type ProductReview = {
  productReviewId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  customerId: string | null;
  orderId: string | null;
  rating: number;
  title: string | null;
  content: string | null;
  status: 'pending' | 'approved' | 'rejected';
  isVerifiedPurchase: boolean;
  isHighlighted: boolean;
  helpfulCount: number;
  unhelpfulCount: number;
  reportCount: number;
  reviewerName: string | null;
  reviewerEmail: string | null;
  adminResponse: string | null;
  adminResponseDate: Date | null;
};

export type ProductReviewMedia = {
  productReviewMediaId: string;
  createdAt: Date;
  updatedAt: Date;
  reviewId: string;
  type: 'image' | 'video' | 'document';
  url: string;
  filename: string | null;
  filesize: number | null;
  mimeType: string | null;
  status: 'pending' | 'approved' | 'rejected';
};

export type ProductReviewVote = {
  productReviewVoteId: string;
  createdAt: Date;
  updatedAt: Date;
  reviewId: string;
  customerId: string | null;
  sessionId: string;
  isHelpful: boolean;
  ipAddress: string | null;
  userAgent: string | null;
};

export type ProductSeo = {
  productSeoId: string;
  productId: string;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  canonicalUrl: string | null;
  robots: string | null;
  structuredData: unknown | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type ProductTag = {
  productTagId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  slug: string | null;
  description: string | null;
  isActive: boolean;
  organizationId: string | null;
  isGlobal: boolean;
};

export type ProductTierPrice = {
  tierPriceId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productVariantId: string | null;
  customerGroupId: string | null;
  quantityMin: number;
  priceCents: number;
};

export type ProductToCategory = {
  productToCategoryId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  productCategoryId: string;
  isPrimary: boolean;
  position: number | null;
};

export type ProductTranslation = {
  productTranslationId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  localeId: string;
  name: string;
  slug: string | null;
  shortDescription: string | null;
  description: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  returnPolicy: string | null;
  warranty: string | null;
  careInstructions: string | null;
  ingredients: string | null;
  usageInstructions: string | null;
  customFields: unknown | null;
  isAutoTranslated: boolean;
  translationSource: string | null;
  translationQuality: string | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  isApproved: boolean;
};

export type ProductType = {
  productTypeId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  slug: string;
};

export type ProductVariant = {
  productVariantId: string;
  createdAt: Date;
  updatedAt: Date;
  productId: string;
  sku: string;
  name: string | null;
  status: 'active' | 'inactive' | 'archived' | 'discontinued';
  isDefault: boolean;
  weight: string | null;
  length: string | null;
  width: string | null;
  height: string | null;
  optionValues: unknown;
  inventoryPolicy: 'tracked' | 'unlimited' | 'backorderable';
  barcode: string | null;
  mpn: string | null;
  position: number | null;
};

export type Promotion = {
  promotionId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  status: 'draft' | 'scheduled' | 'active' | 'paused' | 'expired' | 'cancelled' | 'disabled' | 'pendingApproval';
  scope: 'cart' | 'product' | 'category' | 'organization' | 'shipping' | 'global';
  priority: number;
  startDate: Date;
  endDate: Date | null;
  isActive: boolean;
  isExclusive: boolean;
  stackability: 'none' | 'stackable' | 'exclusive';
  maxUsage: number | null;
  usageCount: number;
  maxUsagePerCustomer: number | null;
  minOrderAmountCents: number | null;
  maxDiscountAmountCents: number | null;
  organizationId: string | null;
  isGlobal: boolean;
  eligibleCustomerGroups: unknown | null;
  excludedCustomerGroups: unknown | null;
  deletedAt: Date | null;
};

export type PromotionAction = {
  promotionActionId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionId: string;
  name: string | null;
  description: string | null;
  actionType: 'discountByPercentage' | 'discountByAmount' | 'discountShipping' | 'freeItem' | 'discountByTier' | 'freeGift';
  value: unknown;
  targetType: string | null;
  targetIds: unknown | null;
  sortOrder: number;
};

export type PromotionCart = {
  cartPromotionId: string;
  createdAt: Date;
  updatedAt: Date;
  basketId: string;
  promotionId: string;
  promotionCouponId: string | null;
  couponCode: string | null;
  discountAmountCents: number;
  currencyCode: string;
  isAutoApplied: boolean;
  isCustomerInitiated: boolean;
  appliedBy: string | null;
  appliedAt: Date;
  status: 'active' | 'removed' | 'expired' | 'invalid';
  validUntil: Date | null;
};

export type PromotionCategory = {
  categoryPromotionId: string;
  productCategoryId: string;
  promotionId: string;
  displayOrder: number;
  bannerText: string | null;
  bannerColor: string | null;
  bannerBackgroundColor: string | null;
  bannerImageUrl: string | null;
  isDisplayedOnCategoryPage: boolean;
  isDisplayedOnProductPage: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PromotionCoupon = {
  promotionCouponId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  promotionId: string | null;
  name: string;
  description: string | null;
  type: 'percentage' | 'fixedAmount' | 'freeShipping' | 'buyXGetY' | 'firstOrder' | 'giftCard';
  discountAmount: string | null;
  currencyCode: string | null;
  minOrderAmountCents: number | null;
  maxDiscountAmountCents: number | null;
  startDate: Date;
  endDate: Date | null;
  isActive: boolean;
  isOneTimeUse: boolean;
  maxUsage: number | null;
  usageCount: number;
  maxUsagePerCustomer: number | null;
  generationMethod: 'manual' | 'automatic' | 'pattern' | 'imported';
  isReferral: boolean;
  referrerId: string | null;
  isPublic: boolean;
  organizationId: string | null;
};

export type PromotionCouponUsage = {
  promotionCouponUsageId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionCouponId: string;
  orderId: string | null;
  customerId: string | null;
  discountAmountCents: number;
  currencyCode: string;
  usedAt: Date;
};

export type PromotionGiftCard = {
  promotionGiftCardId: string;
  code: string;
  type: string | null;
  initialBalanceCents: number;
  currentBalanceCents: number;
  currencyCode: string | null;
  status: string | null;
  purchasedBy: string | null;
  purchaseOrderId: string | null;
  recipientEmail: string | null;
  recipientName: string | null;
  personalMessage: string | null;
  deliveryDate: Date | null;
  isDelivered: boolean | null;
  deliveredAt: Date | null;
  deliveryMethod: string | null;
  assignedTo: string | null;
  assignedAt: Date | null;
  activatedAt: Date | null;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  usageCount: number | null;
  totalRedeemedCents: number | null;
  isReloadable: boolean | null;
  minReloadAmountCents: number | null;
  maxReloadAmountCents: number | null;
  maxBalanceCents: number | null;
  restrictions: unknown | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type PromotionGiftCardTransaction = {
  promotionGiftCardTransactionId: string;
  promotionGiftCardId: string;
  type: string;
  amountCents: number;
  balanceBeforeCents: number;
  balanceAfterCents: number;
  currencyCode: string | null;
  orderId: string | null;
  customerId: string | null;
  performedBy: string | null;
  performedByType: string | null;
  notes: string | null;
  referenceNumber: string | null;
  metadata: unknown | null;
  createdAt: Date | null;
};

export type PromotionProductDiscount = {
  promotionProductDiscountId: string;
  promotionId: string | null;
  name: string;
  description: string | null;
  discountType: 'percentage' | 'fixed_amount';
  discountValue: string;
  currencyCode: string | null;
  startDate: Date;
  endDate: Date | null;
  isActive: boolean;
  priority: number;
  appliesTo: 'specific_products' | 'all_products';
  minimumQuantity: number | null;
  maximumQuantity: number | null;
  minimumAmountCents: number | null;
  maximumDiscountAmountCents: number | null;
  stackable: boolean;
  displayOnProductPage: boolean;
  displayInListing: boolean;
  badgeText: string | null;
  badgeStyle: unknown | null;
  organizationId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PromotionProductDiscountCustomerGroup = {
  promotionProductDiscountCustomerGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionProductDiscountId: string;
  customerGroupId: string;
};

export type PromotionProductDiscountItem = {
  promotionProductDiscountItemId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionProductDiscountId: string;
  productId: string | null;
  productVariantId: string | null;
  productCategoryId: string;
  itemType: 'product' | 'variant' | 'category';
};

export type PromotionRule = {
  promotionRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionId: string;
  name: string | null;
  description: string | null;
  condition: 'cartTotal' | 'itemQuantity' | 'productCategory' | 'customerGroup' | 'firstOrder' | 'dateRange' | 'timeOfDay' | 'dayOfWeek' | 'shippingMethod' | 'paymentMethod' | 'store' | 'channel' | 'country' | 'currency';
  operator: string;
  value: unknown;
  isActive: boolean;
  isRequired: boolean;
  ruleGroup: string | null;
  sortOrder: number;
};

export type PromotionUsage = {
  promotionUsageId: string;
  createdAt: Date;
  updatedAt: Date;
  promotionId: string;
  orderId: string | null;
  customerId: string | null;
  discountAmountCents: number;
  currencyCode: string;
  usedAt: Date;
};

export type RecommendationCandidate = {
  recommendationCandidateId: string;
  organizationId: string;
  storeId: string | null;
  productId: string;
  candidateProductId: string;
  source: string;
  relationType: string;
  score: string;
  reason: unknown | null;
  computedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationCoPurchase = {
  recommendationCoPurchaseId: string;
  organizationId: string;
  storeId: string | null;
  productId: string;
  relatedProductId: string;
  coCount: string;
  lifetimeCoCount: number;
  lastOrderedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationCoView = {
  recommendationCoViewId: string;
  organizationId: string;
  storeId: string | null;
  productId: string;
  relatedProductId: string;
  coViewCount: string;
  lifetimeCoViewCount: number;
  lastViewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationExclusion = {
  recommendationExclusionId: string;
  organizationId: string;
  storeId: string | null;
  productId: string;
  excludedProductId: string;
  scope: string;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationPopular = {
  recommendationPopularId: string;
  organizationId: string;
  storeId: string | null;
  scope: string;
  categoryId: string | null;
  productId: string;
  rank: number;
  score: string;
  computedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationProcessedOrder = {
  orderId: string;
  organizationId: string | null;
  storeId: string | null;
  productIds: string[];
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationProductStat = {
  recommendationProductStatId: string;
  organizationId: string;
  storeId: string | null;
  productId: string;
  orderCount: string;
  lifetimeOrderCount: number;
  lastOrderedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationRule = {
  recommendationRuleId: string;
  organizationId: string;
  storeId: string | null;
  name: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  relationType: string;
  targetSort: string;
  priceBand: string;
  maxItems: number;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type RecommendationTenantStat = {
  recommendationTenantStatId: string;
  organizationId: string;
  storeId: string | null;
  totalOrders: string;
  lastRebuiltAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ReportingReportExecution = {
  reportExecutionId: string;
  reportScheduleId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt: Date;
  completedAt: Date | null;
  fileUrl: string | null;
  fileSize: number | null;
  errorMessage: string | null;
  metadata: unknown | null;
};

export type ReportingReportSchedule = {
  reportScheduleId: string;
  organizationId: string | null;
  name: string;
  reportType: string;
  type: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  parameters: Record<string, unknown>;
  recipients: unknown[];
  format: 'pdf' | 'excel' | 'csv' | 'html';
  isActive: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ReturnRule = {
  returnRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  scope: 'global' | 'category' | 'product';
  categoryId: string | null;
  productId: string | null;
  returnWindowDays: number | null;
  restockingFeePercent: string | null;
  restockingFeeFlatCents: number | null;
  returnShippingCostCents: number | null;
  customerPaysReturnShipping: boolean;
  autoApprove: boolean;
  requiresManualReview: boolean;
  requiresInspection: boolean;
  refundMethod: 'original' | 'storeCredit' | 'either';
  conditions: unknown | null;
  priority: number;
  isActive: boolean;
};

export type Role = {
  roleId: string;
  name: string;
  description: string | null;
  permissions: unknown[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type SalesChannel = {
  salesChannelId: string;
  organizationId: string;
  code: string;
  name: string;
  type: 'web' | 'marketplace' | 'social' | 'pos' | 'agentic' | 'api' | 'other';
  status: 'active' | 'inactive';
  config: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

export type SegmentCustomerProfile = {
  customerProfileId: string;
  customerId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  status: string | null;
  tier: string | null;
  lifetimeValueCents: number;
  totalSpentCents: number;
  averageOrderValueCents: number;
  totalOrders: number;
  firstOrderDate: Date | null;
  lastOrderDate: Date | null;
  daysSinceLastOrder: number | null;
  ordersLast30Days: number;
  ordersLast90Days: number;
  ordersLast12Months: number;
  productViews: number;
  cartCount: number;
  abandonedCarts: number;
  wishlistItemCount: number;
  reviewCount: number;
  averageReviewRating: string | null;
  visitCount: number;
  lastVisitDate: Date | null;
  rfmSegment: string | null;
  engagementScore: string | null;
  churnRisk: string | null;
  riskScore: string | null;
  preferredCategories: unknown | null;
  preferredProducts: unknown | null;
  preferredPaymentMethods: unknown | null;
  preferredShippingMethods: unknown | null;
  deviceUsage: unknown | null;
  tags: unknown | null;
  customAttributes: unknown | null;
  segmentIds: unknown | null;
  organizationId: string | null;
  lastComputedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SegmentDefinition = {
  segmentId: string;
  name: string;
  code: string;
  description: string | null;
  conditions: Record<string, unknown>;
  matchMode: string;
  isActive: boolean;
  isSystem: boolean;
  color: string | null;
  icon: string | null;
  memberCount: number;
  lastEvaluatedAt: Date | null;
  organizationId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type SegmentMembership = {
  segmentMembershipId: string;
  segmentId: string;
  customerId: string;
  snapshotData: unknown | null;
  matchScore: string | null;
  firstMatchedAt: Date;
  lastMatchedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Session = {
  sid: string;
  sess: unknown;
  expire: Date;
};

export type ShippingCarrier = {
  shippingCarrierId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  websiteUrl: string | null;
  trackingUrl: string | null;
  isActive: boolean;
  accountNumber: string | null;
  apiCredentials: unknown | null;
  supportedRegions: unknown | null;
  supportedServices: unknown | null;
  requiresContract: boolean;
  hasApiIntegration: boolean;
  customFields: unknown | null;
  createdBy: string | null;
};

export type ShippingLabel = {
  shippingLabelId: string;
  shippingCarrierId: string;
  carrierName: string | null;
  carrierService: string | null;
  trackingNumber: string;
  labelUrl: string | null;
  labelFormat: string | null;
  status: string | null;
  orderId: string | null;
  fulfillmentId: string | null;
  shipFromName: string | null;
  shipToName: string | null;
  shipToAddressLine1: string | null;
  shipToCity: string | null;
  shipToState: string | null;
  shipToPostalCode: string | null;
  shipToCountry: string | null;
  weight: string | null;
  dimensions: unknown | null;
  shippingCostCents: number | null;
  voidReason: string | null;
  voidedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type ShippingMethod = {
  shippingMethodId: string;
  createdAt: Date;
  updatedAt: Date;
  shippingCarrierId: string | null;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  serviceCode: string | null;
  domesticInternational: 'domestic' | 'international' | 'both';
  estimatedDeliveryDays: unknown | null;
  handlingDays: number | null;
  priority: number | null;
  displayOnFrontend: boolean;
  allowFreeShipping: boolean;
  minWeight: string | null;
  maxWeight: string | null;
  minOrderValueCents: number | null;
  maxOrderValueCents: number | null;
  dimensionRestrictions: unknown | null;
  shippingClass: string | null;
  customFields: unknown | null;
  createdBy: string | null;
};

export type ShippingPackagingType = {
  shippingPackagingTypeId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  weight: string;
  length: string;
  width: string;
  height: string;
  volume: string;
  maxWeight: string | null;
  maxItems: number | null;
  costCents: number | null;
  currencyCode: string;
  recyclable: boolean;
  imageUrl: string | null;
  validCarriers: string[] | null;
  createdBy: string | null;
};

export type ShippingRate = {
  shippingRateId: string;
  createdAt: Date;
  updatedAt: Date;
  shippingZoneId: string;
  shippingMethodId: string;
  name: string | null;
  description: string | null;
  isActive: boolean;
  rateType: 'flat' | 'weightBased' | 'priceBased' | 'itemBased' | 'dimensional' | 'calculated' | 'free';
  baseRateCents: number;
  perItemRateCents: number | null;
  freeThresholdCents: number | null;
  rateMatrix: unknown | null;
  minRateCents: number | null;
  maxRateCents: number | null;
  currencyCode: string;
  taxable: boolean;
  priority: number | null;
  validFrom: Date | null;
  validTo: Date | null;
  conditions: unknown | null;
  createdBy: string | null;
};

export type ShippingSurcharge = {
  shippingSurchargeId: string;
  createdAt: Date;
  updatedAt: Date;
  shippingRateId: string;
  type: 'fuel' | 'remoteArea' | 'residential' | 'oversize' | 'signature' | 'insurance';
  calculationType: 'flat' | 'percentage';
  value: string;
  conditions: unknown | null;
  isActive: boolean;
};

export type ShippingZone = {
  shippingZoneId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  description: string | null;
  isActive: boolean;
  priority: number | null;
  locationType: 'country' | 'state' | 'zipcode' | 'region' | 'continent';
  locations: unknown;
  excludedLocations: unknown | null;
  createdBy: string | null;
};

export type Store = {
  storeId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  slug: string;
  description: string | null;
  storeType: 'merchant_store' | 'organization_store';
  channel: 'physical' | 'digital' | 'hybrid';
  organizationId: string | null;
  isHeadquarters: boolean;
  parentStoreId: string | null;
  logo: string | null;
  banner: string | null;
  favicon: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  theme: string | null;
  colorScheme: unknown | null;
  storeUrl: string | null;
  storeEmail: string | null;
  storePhone: string | null;
  address: unknown | null;
  isActive: boolean;
  isVerified: boolean;
  isFeatured: boolean;
  storeRating: string | null;
  reviewCount: number | null;
  followerCount: number | null;
  productCount: number | null;
  orderCount: number | null;
  storePolicies: unknown | null;
  shippingMethods: string[] | null;
  paymentMethods: string[] | null;
  settings: unknown | null;
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string[] | null;
  socialLinks: unknown | null;
  openingHours: unknown | null;
  customPages: unknown | null;
  customFields: unknown | null;
  metadata: unknown | null;
  taxZoneId: string | null;
  priceRoundingRules: Record<string, unknown> | null;
  defaultLanguage: string | null;
};

export type StoreCreditLedger = {
  storeCreditLedgerId: string;
  customerId: string;
  entryType: 'credit' | 'debit' | 'adjustment' | 'expiry';
  referenceType: string | null;
  referenceId: string | null;
  amountCents: number;
  balanceAfterCents: number;
  currencyCode: string;
  reason: string | null;
  notes: string | null;
  createdBy: string | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type StoreCurrency = {
  storeCurrencyId: string;
  createdAt: Date;
  updatedAt: Date;
  storeId: string;
  currencyId: string;
  isDefault: boolean;
  isActive: boolean;
};

export type StoreCurrencySettings = {
  storeCurrencySettingsId: string;
  createdAt: Date;
  updatedAt: Date;
  storeId: string;
  baseCurrencyId: string;
  displayCurrencyId: string;
  allowCustomerCurrencySelection: boolean;
  showCurrencySelector: boolean;
  autoUpdateRates: boolean;
  rateUpdateFrequency: number | null;
  activeProviderCode: string | null;
  markupPercentage: string;
  roundPrecision: number;
  roundingMethod: 'up' | 'down' | 'ceiling' | 'floor' | 'half_up' | 'half_down' | 'half_even';
  priceDisplayFormat: 'symbol' | 'code' | 'symbol_code' | 'name';
  updatedBy: string | null;
};

export type StoreDispatch = {
  dispatchId: string;
  fromStoreId: string;
  toStoreId: string;
  dispatchNumber: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'dispatched' | 'in_transit' | 'received' | 'cancelled';
  requestedBy: string | null;
  approvedBy: string | null;
  dispatchedBy: string | null;
  receivedBy: string | null;
  requestedAt: Date | null;
  approvedAt: Date | null;
  dispatchedAt: Date | null;
  receivedAt: Date | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

export type StoreDispatchItem = {
  dispatchItemId: string;
  dispatchId: string;
  productId: string;
  variantId: string | null;
  sku: string | null;
  productName: string | null;
  requestedQuantity: number;
  dispatchedQuantity: number;
  receivedQuantity: number;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type StoreHierarchy = {
  storeHierarchyId: string;
  organizationId: string;
  name: string;
  defaultStoreId: string | null;
  storeIds: unknown[];
  sharedInventoryPoolId: string | null;
  sharedCatalogId: string | null;
  settings: Record<string, unknown> | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type StorePickupLocation = {
  pickupLocationId: string;
  storeId: string | null;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
  latitude: string | null;
  longitude: string | null;
  operatingHours: unknown | null;
  contactPhone: string | null;
  contactEmail: string | null;
  instructions: string | null;
  maxOrdersPerSlot: number | null;
  prepareTimeMinutes: number | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type StoreSalesChannel = {
  storeSalesChannelId: string;
  storeId: string;
  salesChannelId: string;
  isDefault: boolean;
  isActive: boolean;
  settings: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

export type StoreSettings = {
  storeSettingsId: string;
  storeId: string;
  inventoryMode: string | null;
  inventoryLocationId: string | null;
  priceListId: string | null;
  taxProfileId: string | null;
  canFulfillOnline: boolean | null;
  canPickupInStore: boolean | null;
  localDeliveryEnabled: boolean | null;
  localDeliveryRadius: string | null;
  localDeliveryRadiusUnit: string | null;
  operatingHours: unknown | null;
  pickupHours: unknown | null;
  pickupLeadTimeMinutes: number | null;
  maxDailyPickups: number | null;
  customSettings: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type StoredPaymentMethod = {
  storedPaymentMethodId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  nickname: string | null;
  paymentMethod: 'creditCard' | 'debitCard' | 'paypal' | 'applePay' | 'googlePay' | 'bankTransfer';
  provider: 'stripe' | 'square' | 'braintree' | 'adyen' | 'cybersource' | 'authorizenet';
  token: string;
  lastFour: string | null;
  cardType: string | null;
  expiryMonth: string | null;
  expiryYear: string | null;
  cardholderName: string | null;
  customerAddressId: string | null;
  billingAddress: unknown | null;
  isDefault: boolean;
  isExpired: boolean;
  customerPaymentProfileId: string | null;
};

export type SubscriptionDunningAttempt = {
  dunningAttemptId: string;
  customerSubscriptionId: string;
  subscriptionOrderId: string | null;
  attemptNumber: number;
  status: string | null;
  amountCents: number;
  currencyCode: string | null;
  scheduledAt: Date;
  attemptedAt: Date | null;
  paymentMethodId: string | null;
  paymentIntentId: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  emailSent: boolean | null;
  emailSentAt: Date | null;
  emailType: string | null;
  smsSent: boolean | null;
  smsSentAt: Date | null;
  action: string | null;
  actionTakenBy: string | null;
  actionTakenAt: Date | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SubscriptionOrder = {
  subscriptionOrderId: string;
  customerSubscriptionId: string;
  orderId: string | null;
  billingCycleNumber: number;
  periodStart: Date;
  periodEnd: Date;
  status: string | null;
  subtotalCents: number;
  discountAmountCents: number | null;
  taxAmountCents: number | null;
  shippingAmountCents: number | null;
  totalAmountCents: number;
  currencyCode: string | null;
  scheduledAt: Date | null;
  processedAt: Date | null;
  paidAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
  retryCount: number | null;
  nextRetryAt: Date | null;
  paymentIntentId: string | null;
  invoiceId: string | null;
  isProrated: boolean | null;
  lineItems: unknown | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SubscriptionPause = {
  subscriptionPauseId: string;
  customerSubscriptionId: string;
  status: string | null;
  pausedAt: Date;
  scheduledResumeAt: Date | null;
  actualResumeAt: Date | null;
  reason: string | null;
  customerNote: string | null;
  pausedBy: string | null;
  resumedBy: string | null;
  pauseDays: number | null;
  billingCyclesSkipped: number | null;
  creditAmountCents: number | null;
  creditApplied: boolean | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SubscriptionPlan = {
  subscriptionPlanId: string;
  subscriptionProductId: string;
  name: string;
  slug: string | null;
  description: string | null;
  billingInterval: string;
  billingIntervalCount: number | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  currencyCode: string | null;
  setupFeeCents: number | null;
  trialDays: number | null;
  contractLength: number | null;
  isContractRequired: boolean | null;
  discountPercent: string | null;
  discountAmountCents: number | null;
  freeShippingThresholdCents: number | null;
  includesFreeShipping: boolean | null;
  includedProducts: unknown | null;
  features: unknown | null;
  metadata: unknown | null;
  sortOrder: number | null;
  isPopular: boolean | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SubscriptionProduct = {
  subscriptionProductId: string;
  productId: string;
  isSubscriptionOnly: boolean | null;
  allowOneTimePurchase: boolean | null;
  minSubscriptionLength: number | null;
  maxSubscriptionLength: number | null;
  trialDays: number | null;
  trialRequiresPayment: boolean | null;
  billingAnchor: string | null;
  billingAnchorDay: number | null;
  prorateOnChange: boolean | null;
  allowPause: boolean | null;
  maxPauseDays: number | null;
  maxPausesPerYear: number | null;
  allowSkip: boolean | null;
  maxSkipsPerYear: number | null;
  allowEarlyCancel: boolean | null;
  cancelNoticeDays: number | null;
  earlyTerminationFeeCents: number | null;
  autoRenew: boolean | null;
  renewalReminderDays: number | null;
  metadata: unknown | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type Supplier = {
  supplierId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  isApproved: boolean;
  status: 'active' | 'inactive' | 'pending' | 'suspended' | 'blacklisted';
  rating: string | null;
  taxId: string | null;
  paymentTerms: string | null;
  paymentMethod: string | null;
  currencyCode: string;
  minOrderValueCents: number | null;
  leadTime: number | null;
  notes: string | null;
  categories: string[] | null;
  tags: string[] | null;
  customFields: unknown | null;
  organizationId: string | null;
};

export type SupplierAddress = {
  supplierAddressId: string;
  createdAt: Date;
  updatedAt: Date;
  supplierId: string;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  addressType: 'headquarters' | 'billing' | 'warehouse' | 'returns' | 'manufacturing';
  isDefault: boolean;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  notes: string | null;
  isActive: boolean;
};

export type SupplierProduct = {
  supplierProductId: string;
  createdAt: Date;
  updatedAt: Date;
  supplierId: string;
  productId: string;
  productVariantId: string | null;
  sku: string;
  supplierSku: string | null;
  supplierProductName: string | null;
  status: 'active' | 'inactive' | 'discontinued' | 'pending';
  isPreferred: boolean;
  unitCostCents: number;
  currencyCode: string;
  minimumOrderQuantity: number | null;
  leadTime: number | null;
  packagingInfo: unknown | null;
  dimensions: unknown | null;
  weight: string | null;
  lastOrderedAt: Date | null;
  notes: string | null;
};

export type SupplierPurchaseOrder = {
  supplierPurchaseOrderId: string;
  createdAt: Date;
  updatedAt: Date;
  poNumber: string;
  supplierId: string;
  distributionWarehouseId: string;
  status: 'draft' | 'pending' | 'approved' | 'sent' | 'confirmed' | 'partial' | 'completed' | 'cancelled';
  orderType: 'standard' | 'restock' | 'backOrder' | 'special' | 'emergency';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  orderDate: Date;
  expectedDeliveryDate: Date | null;
  deliveryDate: Date | null;
  shippingMethod: string | null;
  trackingNumber: string | null;
  carrierName: string | null;
  paymentTerms: string | null;
  currencyCode: string;
  subtotalCents: number;
  taxCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  notes: string | null;
  supplierNotes: string | null;
  attachments: unknown | null;
  approvedAt: Date | null;
  sentAt: Date | null;
  confirmedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
};

export type SupplierPurchaseOrderItem = {
  supplierPurchaseOrderItemId: string;
  createdAt: Date;
  updatedAt: Date;
  supplierPurchaseOrderId: string;
  supplierProductId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  supplierSku: string | null;
  name: string;
  description: string | null;
  quantity: number;
  receivedQuantity: number;
  unitCostCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  status: 'pending' | 'partial' | 'received' | 'cancelled' | 'backOrdered';
  expectedDeliveryDate: Date | null;
  receivedAt: Date | null;
  notes: string | null;
};

export type SupplierReceivingItem = {
  supplierReceivingItemId: string;
  createdAt: Date;
  updatedAt: Date;
  supplierReceivingRecordId: string;
  supplierPurchaseOrderItemId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  name: string;
  expectedQuantity: number | null;
  receivedQuantity: number;
  rejectedQuantity: number;
  distributionWarehouseBinId: string | null;
  lotNumber: string | null;
  serialNumbers: string[] | null;
  expiryDate: Date | null;
  status: 'received' | 'inspecting' | 'accepted' | 'rejected' | 'partial';
  acceptanceStatus: 'pending' | 'accepted' | 'rejected' | 'partial' | null;
  inspectionNotes: string | null;
  discrepancyReason: string | null;
  processedAt: Date | null;
  processedBy: string | null;
};

export type SupplierReceivingRecord = {
  supplierReceivingRecordId: string;
  createdAt: Date;
  updatedAt: Date;
  receiptNumber: string;
  supplierPurchaseOrderId: string | null;
  distributionWarehouseId: string;
  supplierId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'disputed';
  receivedDate: Date;
  carrierName: string | null;
  trackingNumber: string | null;
  packageCount: number | null;
  notes: string | null;
  discrepancies: boolean;
  attachments: unknown | null;
  completedAt: Date | null;
};

export type SupportAgent = {
  supportAgentId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: string | null;
  department: string | null;
  skills: string[] | null;
  languages: string[] | null;
  isActive: boolean | null;
  isAvailable: boolean | null;
  maxTickets: number | null;
  currentTickets: number | null;
  totalTicketsHandled: number | null;
  averageResponseTimeMinutes: number | null;
  averageResolutionTimeMinutes: number | null;
  satisfactionScore: string | null;
  satisfactionCount: number | null;
  timezone: string | null;
  workingHours: unknown | null;
  notificationPreferences: unknown | null;
  metadata: unknown | null;
  lastActiveAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SupportAttachment = {
  supportAttachmentId: string;
  supportTicketId: string;
  supportMessageId: string | null;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storageUrl: string;
  thumbnailUrl: string | null;
  uploadedBy: string | null;
  uploadedByType: string | null;
  isPublic: boolean | null;
  isScanned: boolean | null;
  isSafe: boolean | null;
  metadata: unknown | null;
  createdAt: Date | null;
};

export type SupportFaqArticle = {
  faqArticleId: string;
  faqCategoryId: string | null;
  title: string;
  slug: string | null;
  content: string;
  contentHtml: string | null;
  excerpt: string | null;
  keywords: string[] | null;
  relatedArticleIds: string[] | null;
  views: number | null;
  uniqueViews: number | null;
  helpfulYes: number | null;
  helpfulNo: number | null;
  helpfulScore: string | null;
  sortOrder: number | null;
  isPublished: boolean | null;
  isFeatured: boolean | null;
  isPinned: boolean | null;
  publishedAt: Date | null;
  authorId: string | null;
  authorName: string | null;
  lastEditedBy: string | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SupportFaqCategory = {
  faqCategoryId: string;
  parentCategoryId: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  icon: string | null;
  color: string | null;
  imageUrl: string | null;
  sortOrder: number | null;
  articleCount: number | null;
  isActive: boolean | null;
  isFeatured: boolean | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SupportMessage = {
  supportMessageId: string;
  supportTicketId: string;
  senderId: string | null;
  senderType: string;
  senderName: string | null;
  senderEmail: string | null;
  message: string;
  messageHtml: string | null;
  messageType: string | null;
  isInternal: boolean | null;
  isAutoReply: boolean | null;
  isRead: boolean | null;
  readAt: Date | null;
  readBy: string | null;
  metadata: unknown | null;
  createdAt: Date | null;
};

export type SupportPriceAlert = {
  priceAlertId: string;
  customerId: string | null;
  email: string | null;
  phone: string | null;
  productId: string;
  productVariantId: string | null;
  productName: string | null;
  variantName: string | null;
  sku: string | null;
  status: string | null;
  alertType: string | null;
  targetPriceCents: number | null;
  percentageDrop: string | null;
  originalPriceCents: number | null;
  currentPriceCents: number | null;
  currencyCode: string | null;
  notificationChannel: string | null;
  notifiedAt: Date | null;
  notifiedPriceCents: number | null;
  notificationCount: number | null;
  lastNotifiedAt: Date | null;
  purchasedAt: Date | null;
  purchaseOrderId: string | null;
  expiresAt: Date | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type SupportTicket = {
  supportTicketId: string;
  ticketNumber: string;
  customerId: string | null;
  orderId: string | null;
  email: string;
  name: string | null;
  phone: string | null;
  subject: string;
  description: string | null;
  status: string | null;
  priority: string | null;
  category: string | null;
  subcategory: string | null;
  channel: string | null;
  assignedAgentId: string | null;
  lastMessageBy: string | null;
  lastMessageByType: string | null;
  lastMessageAt: Date | null;
  firstResponseAt: Date | null;
  responseTimeMinutes: number | null;
  resolvedAt: Date | null;
  resolutionTimeMinutes: number | null;
  resolutionType: string | null;
  resolutionNotes: string | null;
  customerSatisfaction: number | null;
  customerFeedback: string | null;
  feedbackRequested: boolean | null;
  feedbackRequestedAt: Date | null;
  tags: string[] | null;
  isEscalated: boolean | null;
  escalatedTo: string | null;
  escalatedAt: Date | null;
  escalationReason: string | null;
  isSpam: boolean | null;
  reopenCount: number | null;
  customFields: unknown | null;
  metadata: unknown | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  closedAt: Date | null;
  dueAt: Date | null;
};

export type SystemConfiguration = {
  configId: string;
  createdAt: Date;
  updatedAt: Date;
  systemMode: 'marketplace' | 'multi_store' | 'single_store';
  isActive: boolean;
  features: unknown | null;
  organizationSettings: unknown | null;
  platformSettings: unknown | null;
  securitySettings: unknown | null;
  notificationSettings: unknown | null;
  integrationSettings: unknown | null;
  metadata: unknown | null;
};

export type TaxCalculation = {
  taxCalculationId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  orderId: string | null;
  invoiceId: string | null;
  basketId: string | null;
  customerId: string | null;
  calculationMethod: 'unitBased' | 'itemBased';
  status: 'pending' | 'completed' | 'failed';
  sourceType: 'order' | 'invoice' | 'basket';
  sourceId: string | null;
  taxAddress: unknown | null;
  taxableAmountCents: number;
  taxExemptAmountCents: number;
  taxAmountCents: number;
  totalAmountCents: number;
  currencyCode: string;
  exchangeRate: string;
  taxProviderResponse: unknown | null;
  taxProviderReference: string | null;
  errorMessage: string | null;
};

export type TaxCalculationApplied = {
  taxCalculationAppliedId: string;
  createdAt: Date;
  updatedAt: Date;
  calculationId: string;
  calculationLineId: string | null;
  taxRateId: string | null;
  taxRateName: string;
  taxZoneId: string | null;
  taxZoneName: string | null;
  taxCategoryId: string | null;
  taxCategoryName: string | null;
  jurisdictionLevel: 'country' | 'state' | 'county' | 'city' | 'district' | 'special';
  jurisdictionName: string;
  rate: string;
  isCompound: boolean;
  taxableAmountCents: number;
  taxAmountCents: number;
};

export type TaxCalculationLine = {
  taxCalculationLineId: string;
  createdAt: Date;
  updatedAt: Date;
  calculationId: string;
  lineItemId: string | null;
  lineItemType: string;
  productId: string | null;
  productVariantId: string | null;
  sku: string | null;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  discountAmountCents: number;
  taxableAmountCents: number;
  taxExemptAmountCents: number;
  taxCategoryId: string | null;
  taxCategoryCode: string | null;
};

export type TaxCategory = {
  taxCategoryId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  isDefault: boolean;
  sortOrder: number;
  isActive: boolean;
};

export type TaxNexus = {
  taxNexusId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  name: string;
  country: string;
  region: string | null;
  regionCode: string | null;
  city: string | null;
  postalCode: string | null;
  streetAddress: string | null;
  taxId: string | null;
  registrationNumber: string | null;
  isDefault: boolean;
  startDate: Date;
  endDate: Date | null;
  isActive: boolean;
  notes: string | null;
};

export type TaxProviderLog = {
  taxProviderLogId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  provider: 'internal' | 'avalara' | 'taxjar' | 'external';
  requestType: 'calculation' | 'verification' | 'filing' | 'refund' | 'adjustment' | 'validation';
  entityType: string;
  entityId: string | null;
  requestData: unknown | null;
  responseData: unknown | null;
  responseStatus: number | null;
  isSuccess: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  processingTimeMs: number | null;
  providerReference: string | null;
};

export type TaxRate = {
  taxRateId: string;
  createdAt: Date;
  updatedAt: Date;
  taxCategoryId: string;
  taxZoneId: string;
  name: string;
  rate: string;
  type: 'percentage' | 'fixed';
  priority: number;
  isCompound: boolean;
  includeInPrice: boolean;
  isShippingTaxable: boolean;
  fixedAmountCents: number | null;
  minimumAmountCents: number | null;
  maximumAmountCents: number | null;
  thresholdCents: number | null;
  startDate: Date;
  endDate: Date | null;
  isActive: boolean;
};

export type TaxReport = {
  taxReportId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  name: string;
  reportType: 'sales' | 'filing' | 'jurisdiction' | 'summary' | 'exemption' | 'audit';
  dateFrom: Date;
  dateTo: Date;
  taxJurisdictions: unknown | null;
  fileUrl: string | null;
  fileFormat: 'csv' | 'xlsx' | 'pdf' | 'json' | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  generatedBy: string | null;
  parameters: unknown | null;
  results: unknown | null;
  errorMessage: string | null;
};

export type TaxRule = {
  taxRuleId: string;
  createdAt: Date;
  updatedAt: Date;
  taxRateId: string;
  name: string | null;
  description: string | null;
  conditionType: 'product' | 'category' | 'brand';
  conditionValue: unknown;
  sortOrder: number;
  isActive: boolean;
};

export type TaxSettings = {
  taxSettingsId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  calculationMethod: 'unitBased' | 'itemBased';
  pricesIncludeTax: boolean;
  displayPricesWithTax: boolean;
  taxBasedOn: 'shippingAddress' | 'billingAddress';
  shippingTaxClass: string | null;
  displayTaxTotals: 'itemized' | 'summary';
  applyTaxToShipping: boolean;
  applyDiscountBeforeTax: boolean;
  roundTaxAtSubtotal: boolean;
  taxDecimalPlaces: number;
  defaultTaxCategory: string | null;
  defaultTaxZone: string | null;
  taxProvider: 'internal' | 'external' | null;
  taxProviderSettings: unknown | null;
};

export type TaxVatRegistration = {
  vatRegistrationId: string;
  createdAt: Date;
  updatedAt: Date;
  organizationId: string;
  countryCode: string;
  vatNumber: string;
  tradingName: string | null;
  legalName: string | null;
  registrationType: 'standard' | 'oss' | 'ioss' | 'moss' | 'non_union' | 'distance_selling';
  isVerified: boolean;
  verifiedAt: Date | null;
  verificationSource: string | null;
  verificationRequestId: string | null;
  verificationResponse: unknown | null;
  registrationDate: Date | null;
  deregistrationDate: Date | null;
  effectiveFrom: Date | null;
  effectiveUntil: Date | null;
  annualThresholdCents: number | null;
  thresholdCurrency: string | null;
  currentYearSalesCents: number | null;
  thresholdExceeded: boolean | null;
  isActive: boolean;
  notes: string | null;
  certificateUrl: string | null;
};

export type TaxVatValidationLog = {
  vatValidationLogId: string;
  createdAt: Date;
  customerId: string | null;
  organizationId: string | null;
  orderId: string | null;
  vatNumber: string;
  countryCode: string;
  vatNumberFormatted: string | null;
  isValid: boolean | null;
  validationStatus: 'valid' | 'invalid' | 'unavailable' | 'timeout' | 'error' | 'format_invalid';
  validationSource: 'vies' | 'hmrc' | 'manual' | 'cache' | 'format';
  requestId: string | null;
  response: unknown | null;
  companyName: string | null;
  companyAddress: string | null;
  companyCity: string | null;
  companyPostalCode: string | null;
  validatedAt: Date;
  responseTimeMs: number | null;
  expiresAt: Date | null;
  reverseChargeApplicable: boolean | null;
  ipAddress: string | null;
  context: string | null;
};

export type TaxZone = {
  taxZoneId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  code: string;
  description: string | null;
  isDefault: boolean;
  countries: unknown;
  states: unknown | null;
  postcodes: unknown | null;
  cities: unknown | null;
  isActive: boolean;
};

export type Theme = {
  themeId: string;
  slug: string;
  name: string;
  description: string | null;
  version: string;
  type: 'built_in' | 'custom';
  status: 'draft' | 'active' | 'archived';
  author: string | null;
  screenshotUrl: string | null;
  previewUrl: string | null;
  settingsSchema: unknown;
  defaultSettings: unknown;
  layout: unknown;
  components: unknown;
  assets: Record<string, unknown>;
  tags: unknown[];
  isCustomizable: boolean;
  organizationId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ThemeAssignment = {
  storeId: string;
  themeId: string;
  organizationId: string;
  overrideId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ThemeOverride = {
  overrideId: string;
  storeId: string;
  themeId: string;
  organizationId: string;
  settings: Record<string, unknown>;
  customCss: string | null;
  customLogoUrl: string | null;
  customFaviconUrl: string | null;
  customBannerUrl: string | null;
  customHeadTags: unknown[] | null;
  customBodyAttributes: Record<string, unknown> | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type TrackingConfig = {
  configId: string;
  storeId: string;
  organizationId: string;
  status: string;
  gtm: unknown | null;
  metaCapi: unknown | null;
  eventMappings: unknown[];
  defaultConsentCategory: string;
  hashPii: boolean;
  serverSideEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type User = {
  userId: string;
  email: string;
  passwordHash: string;
  userType: string;
  status: string;
  firstName: string | null;
  lastName: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  mfaEnabled: boolean;
  loginCount: number;
  failedLoginAttempts: number;
  createdAt: Date;
  updatedAt: Date;
};

export type WarehousePickPack = {
  warehousePickPackId: string;
  distributionWarehouseId: string;
  pickPackNumber: string;
  orderId: string | null;
  fulfillmentId: string | null;
  status: 'pending' | 'picking' | 'picked' | 'packing' | 'packed' | 'completed' | 'cancelled';
  items: unknown | null;
  assignedTo: string | null;
  pickingStartedAt: Date | null;
  pickingCompletedAt: Date | null;
  packingStartedAt: Date | null;
  packingCompletedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WarehouseReceiving = {
  warehouseReceivingId: string;
  distributionWarehouseId: string;
  receiptNumber: string;
  sourceType: string;
  sourceId: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  expectedDate: Date | null;
  receivedDate: Date | null;
  carrierName: string | null;
  trackingNumber: string | null;
  packageCount: number | null;
  notes: string | null;
  hasDiscrepancies: boolean;
  items: unknown | null;
  completedAt: Date | null;
  receivedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WebhookDelivery = {
  webhookDeliveryId: string;
  webhookEndpointId: string;
  eventType: string;
  eventId: string;
  payload: unknown;
  status: 'pending' | 'success' | 'failed' | 'retrying';
  attempts: number;
  lastAttemptAt: Date | null;
  nextRetryAt: Date | null;
  responseStatus: number | null;
  responseBody: string | null;
  errorMessage: string | null;
  duration: number | null;
  lockedBy: string | null;
  lockedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WebhookEndpoint = {
  webhookEndpointId: string;
  organizationId: string | null;
  name: string;
  url: string;
  secret: string;
  events: unknown[];
  isActive: boolean;
  headers: unknown | null;
  retryPolicy: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

