# Product Feature

## Overview

The Product feature manages the product catalog, including products, variants, bundles, media, and categorization. It supports both organization/admin operations and customer-facing product browsing.

## Pricing Boundary

Product is **catalog-only** — `Product` and `ProductVariant` entities and their
tables carry no price fields. Prices are owned by the
[pricing module](./pricing.md) (`productBasePrice`, integer cents) and reach
product use cases through the consumer-owned `ProductPricingPort`
(`application/ports/`) backed by `infrastructure/acl/ProductPricingAdapter`.

- API DTOs expose `basePriceCents`, `salePriceCents`, `compareAtPriceCents`,
  `costPriceCents`, `effectivePriceCents`, and `currency` — always integer cents.
- Search/list filters accept `priceMinCents`/`priceMaxCents`; `price_asc` /
  `price_desc` ordering sorts on the product-level base price.
- Views format cents to display strings at render time (`(cents / 100)`).

## Product Relationships & Recommendations

Product owns **merchant curation** of recommendations, entered during product
setup, in the `productRelated` table (`ManageProductRelationshipsUseCase`):

| Type                       | Storefront meaning                     | Used by recommendations |
| -------------------------- | -------------------------------------- | ----------------------- |
| `related`                  | Alternatives — "You may also like"     | Yes                     |
| `accessory` / `cross_sell` | Complements — "Complete your purchase" | Yes                     |
| `up_sell`                  | Premium option — "Upgrade"             | Yes                     |
| `grouped`                  | Grouped-product children               | No                      |
| `bundle`                   | Reserved for the bundles feature       | No                      |

`position` is the merchant's ordering. `isAutomated = true` marks a link the
merchant accepted from a computed suggestion. It is still a manual link.

Computed recommendations (frequently bought together, category/tag rules,
similarity, best sellers) and the storefront placement/blending logic live in
the optional **recommendation** module. It reads these manual links through an
ACL port and always ranks them first. The product module does not depend on it.

See the full design, including known gaps in the current related/similar
implementation (`categoryId` fallback, legacy `relatedProducts` uuid arrays, PDP
wiring): [Recommendation Module](./recommendation.md).

---

## Use Cases

| ID         | Use Case                 | Actor          | Purpose                                                                                  |
| ---------- | ------------------------ | -------------- | ---------------------------------------------------------------------------------------- |
| UC-PRD-001 | List Products            | Merchant/Admin | List all products (including unpublished) with optional status/category/search filtering |
| UC-PRD-002 | Create Product           | Merchant/Admin | Create a new product with a master variant in draft status                               |
| UC-PRD-003 | Get Product Details      | Merchant/Admin | Retrieve full product details including variants, categories, and media                  |
| UC-PRD-004 | Update Product           | Merchant/Admin | Update an existing product's fields (name, description, price, etc.)                     |
| UC-PRD-005 | Update Product Status    | Merchant/Admin | Change a product's status (draft, active, archived)                                      |
| UC-PRD-006 | Publish Product          | Merchant/Admin | Publish a product to make it visible on the storefront                                   |
| UC-PRD-007 | Unpublish Product        | Merchant/Admin | Unpublish a product to hide it from the storefront                                       |
| UC-PRD-008 | Delete Product           | Merchant/Admin | Soft delete a product (cannot delete products with open orders)                          |
| UC-PRD-009 | Search Products          | Customer/Guest | Search published products by text, category, or price range with sorting                 |
| UC-PRD-010 | Get Featured Products    | Customer/Guest | Retrieve curated featured products for storefront display                                |
| UC-PRD-011 | Get Products by Category | Customer/Guest | Browse published products in a category including subcategories                          |
| UC-PRD-012 | List Products            | Customer/Guest | Browse all published products with sorting and pagination                                |
| UC-PRD-013 | Get Related Products     | Customer/Guest | Retrieve products related to a specific product (by category, tags, or recommendations)  |
| UC-PRD-014 | Get Product Details      | Customer/Guest | Retrieve a published product's details by ID or slug for storefront display              |
| UC-PRD-015 | List Bundles             | Merchant/Admin | List all product bundles                                                                 |
| UC-PRD-016 | Create Bundle            | Merchant/Admin | Create a product bundle (fixed, dynamic, mix_match) with a discount type                 |
| UC-PRD-017 | Get Bundle               | Merchant/Admin | Retrieve a specific product bundle by ID                                                 |
| UC-PRD-018 | Update Bundle            | Merchant/Admin | Update an existing bundle's discount or active status                                    |
| UC-PRD-019 | Delete Bundle            | Merchant/Admin | Permanently delete a product bundle                                                      |
| UC-PRD-020 | Manage Bundle Items      | Merchant/Admin | Add, update, or remove items within a product bundle                                     |
| UC-PRD-021 | Get Active Bundles       | Customer/Guest | Retrieve active product bundles for storefront display                                   |
| UC-PRD-022 | Get Bundle Details       | Customer/Guest | Retrieve details of a specific product bundle                                            |
| UC-PRD-023 | Get Bundle for Product   | Customer/Guest | Retrieve bundles that include a specific product                                         |
| UC-PRD-024 | Calculate Bundle Price   | Customer/Guest | Calculate the price of a bundle based on selected items and quantities                   |

## Events Emitted

| Event                    | Trigger                 | Payload                         |
| ------------------------ | ----------------------- | ------------------------------- |
| `product.created`        | Product created         | productId, name, sku            |
| `product.updated`        | Product modified        | productId, changes              |
| `product.deleted`        | Product deleted         | productId                       |
| `product.published`      | Product published       | productId                       |
| `product.unpublished`    | Product unpublished     | productId                       |
| `product.archived`       | Product archived        | productId                       |
| `product.status_changed` | Status changed          | productId, oldStatus, newStatus |
| `product.price_changed`  | Price modified          | productId, oldPrice, newPrice   |
| `product.viewed`         | Customer viewed product | productId, customerId           |
| `bundle.created`         | Bundle created          | bundleId, productId             |
| `bundle.purchased`       | Bundle purchased        | bundleId, orderId               |

---

## Integration Test Coverage

| Use Case                 | Test File                                | Status |
| ------------------------ | ---------------------------------------- | ------ |
| UC-PRD-001               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-002               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-003               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-004               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-005               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-006               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-007               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-008               | `product/organization/lifecycle.test.ts` | ✅     |
| UC-PRD-009               | `product/customer/search.test.ts`        | ✅     |
| UC-PRD-010               | `product/customer/browsing.test.ts`      | ✅     |
| UC-PRD-011               | `product/customer/categories.test.ts`    | ✅     |
| UC-PRD-012               | `product/customer/browsing.test.ts`      | ✅     |
| UC-PRD-013               | `product/customer/browsing.test.ts`      | ✅     |
| UC-PRD-014               | `product/customer/browsing.test.ts`      | ✅     |
| UC-PRD-015 to UC-PRD-020 | `product/organization/bundles.test.ts`   | ✅     |
| UC-PRD-021 to UC-PRD-024 | `product/customer/bundles.test.ts`       | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                          | Controller                                                     | Description                                                                                                  |
| ------ | ----------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| GET    | `/admin/catalog/brands`                                           | `asyncHandler(listAdminBrands)`                                | —                                                                                                            |
| POST   | `/admin/catalog/brands`                                           | `asyncHandler(createBrand)`                                    | —                                                                                                            |
| GET    | `/admin/catalog/brands/:brandId`                                  | `asyncHandler(viewBrand)`                                      | —                                                                                                            |
| POST   | `/admin/catalog/brands/:brandId`                                  | `asyncHandler(updateBrand)`                                    | —                                                                                                            |
| DELETE | `/admin/catalog/brands/:brandId`                                  | `asyncHandler(deleteBrand)`                                    | —                                                                                                            |
| GET    | `/admin/catalog/brands/:brandId/edit`                             | `asyncHandler(editBrandForm)`                                  | —                                                                                                            |
| GET    | `/admin/catalog/brands/new`                                       | `asyncHandler(createBrandForm)`                                | —                                                                                                            |
| GET    | `/admin/catalog/categories`                                       | `asyncHandler(listCategories)`                                 | —                                                                                                            |
| POST   | `/admin/catalog/categories`                                       | `asyncHandler(createCategory)`                                 | —                                                                                                            |
| GET    | `/admin/catalog/categories/:categoryId`                           | `asyncHandler(viewCategory)`                                   | —                                                                                                            |
| POST   | `/admin/catalog/categories/:categoryId`                           | `asyncHandler(updateCategory)`                                 | —                                                                                                            |
| PUT    | `/admin/catalog/categories/:categoryId`                           | `asyncHandler(updateCategory)`                                 | —                                                                                                            |
| DELETE | `/admin/catalog/categories/:categoryId`                           | `asyncHandler(deleteCategory)`                                 | —                                                                                                            |
| GET    | `/admin/catalog/categories/:categoryId/edit`                      | `asyncHandler(editCategoryForm)`                               | —                                                                                                            |
| GET    | `/admin/catalog/categories/create`                                | `asyncHandler(createCategoryForm)`                             | —                                                                                                            |
| POST   | `/admin/catalog/categories/reorder`                               | `asyncHandler(reorderCategories)`                              | —                                                                                                            |
| GET    | `/admin/products`                                                 | `asyncHandler(listProducts)`                                   | —                                                                                                            |
| POST   | `/admin/products`                                                 | `asyncHandler(createProduct)`                                  | —                                                                                                            |
| GET    | `/admin/products/:productId`                                      | `asyncHandler(viewProduct)`                                    | —                                                                                                            |
| POST   | `/admin/products/:productId`                                      | `asyncHandler(updateProduct)`                                  | —                                                                                                            |
| PUT    | `/admin/products/:productId`                                      | `asyncHandler(updateProduct)`                                  | —                                                                                                            |
| DELETE | `/admin/products/:productId`                                      | `asyncHandler(deleteProduct)`                                  | —                                                                                                            |
| GET    | `/admin/products/:productId/edit`                                 | `asyncHandler(editProductForm)`                                | —                                                                                                            |
| GET    | `/admin/products/:productId/prices`                               | `asyncHandler(listProductPrices)`                              | Product Prices                                                                                               |
| POST   | `/admin/products/:productId/prices`                               | `asyncHandler(upsertProductPrice)`                             | —                                                                                                            |
| POST   | `/admin/products/:productId/publish`                              | `asyncHandler(publishProduct)`                                 | —                                                                                                            |
| GET    | `/admin/products/:productId/qa`                                   | `asyncHandler(listProductQa)`                                  | Product Q&A                                                                                                  |
| POST   | `/admin/products/:productId/qa/:qaId/status`                      | `asyncHandler(updateQaStatus)`                                 | —                                                                                                            |
| POST   | `/admin/products/:productId/relationships`                        | `asyncHandler(addProductRelationship)`                         | Product Relationships (manual recommendation links)                                                          |
| POST   | `/admin/products/:productId/relationships/:relationshipId/delete` | `asyncHandler(removeProductRelationship)`                      | —                                                                                                            |
| GET    | `/admin/products/:productId/reviews/media`                        | `asyncHandler(listReviewMedia)`                                | Product Review Media                                                                                         |
| DELETE | `/admin/products/:productId/reviews/media/:mediaId`               | `asyncHandler(deleteReviewMedia)`                              | —                                                                                                            |
| POST   | `/admin/products/:productId/status`                               | `asyncHandler(updateProductStatus)`                            | —                                                                                                            |
| POST   | `/admin/products/:productId/unpublish`                            | `asyncHandler(unpublishProduct)`                               | —                                                                                                            |
| POST   | `/admin/products/:productId/variants/:variantId/inventory-policy` | `asyncHandler(updateVariantInventoryPolicy)`                   | —                                                                                                            |
| GET    | `/admin/products/categories`                                      | `asyncHandler(listProductCategories)`                          | Product Categories (standalone productCategory records)                                                      |
| POST   | `/admin/products/categories`                                      | `asyncHandler(createProductCategory)`                          | —                                                                                                            |
| POST   | `/admin/products/categories/:categoryId`                          | `asyncHandler(updateProductCategory)`                          | —                                                                                                            |
| DELETE | `/admin/products/categories/:categoryId`                          | `asyncHandler(deleteProductCategory)`                          | —                                                                                                            |
| GET    | `/admin/products/categories/:categoryId/edit`                     | `asyncHandler(editProductCategoryForm)`                        | —                                                                                                            |
| GET    | `/admin/products/categories/create`                               | `asyncHandler(createProductCategoryForm)`                      | —                                                                                                            |
| GET    | `/admin/products/create`                                          | `asyncHandler(createProductForm)`                              | —                                                                                                            |
| GET    | `/admin/products/tags`                                            | `asyncHandler(listProductTags)`                                | Product Tags                                                                                                 |
| POST   | `/admin/products/tags`                                            | `asyncHandler(createProductTag)`                               | —                                                                                                            |
| DELETE | `/admin/products/tags/:tagId`                                     | `asyncHandler(deleteProductTag)`                               | —                                                                                                            |
| GET    | `/business/attribute-groups`                                      | `asyncHandler(attributeGroupController.listAttributeGroups)`   | —                                                                                                            |
| POST   | `/business/attribute-groups`                                      | `asyncHandler(attributeGroupController.createAttributeGroup)`  | —                                                                                                            |
| GET    | `/business/attribute-groups/:id`                                  | `asyncHandler(attributeGroupController.getAttributeGroup)`     | —                                                                                                            |
| PUT    | `/business/attribute-groups/:id`                                  | `asyncHandler(attributeGroupController.updateAttributeGroup)`  | —                                                                                                            |
| DELETE | `/business/attribute-groups/:id`                                  | `asyncHandler(attributeGroupController.deleteAttributeGroup)`  | —                                                                                                            |
| GET    | `/business/attribute-groups/code/:code`                           | `asyncHandler(attributeGroupController.getAttributeGroupByCod` | —                                                                                                            |
| POST   | `/business/attribute-options`                                     | `asyncHandler(attributeOptionController.createAttributeOption` | —                                                                                                            |
| GET    | `/business/attribute-options/:id`                                 | `asyncHandler(attributeOptionController.getAttributeOption)`   | —                                                                                                            |
| PUT    | `/business/attribute-options/:id`                                 | `asyncHandler(attributeOptionController.updateAttributeOption` | —                                                                                                            |
| DELETE | `/business/attribute-options/:id`                                 | `asyncHandler(attributeOptionController.deleteAttributeOption` | —                                                                                                            |
| GET    | `/business/attribute-options/attribute/:attributeId`              | `asyncHandler(attributeOptionController.getOptionsByAttribute` | —                                                                                                            |
| GET    | `/business/attribute-options/attribute/:attributeId/value/:value` | `asyncHandler(attributeOptionController.getOptionByValue)`     | —                                                                                                            |
| GET    | `/business/attribute-sets`                                        | `asyncHandler(attributeSetController.listAttributeSets)`       | —                                                                                                            |
| POST   | `/business/attribute-sets`                                        | `asyncHandler(attributeSetController.createAttributeSet)`      | —                                                                                                            |
| GET    | `/business/attribute-sets/:id`                                    | `asyncHandler(attributeSetController.getAttributeSet)`         | —                                                                                                            |
| PUT    | `/business/attribute-sets/:id`                                    | `asyncHandler(attributeSetController.updateAttributeSet)`      | —                                                                                                            |
| DELETE | `/business/attribute-sets/:id`                                    | `asyncHandler(attributeSetController.deleteAttributeSet)`      | —                                                                                                            |
| POST   | `/business/attribute-sets/:id/attributes`                         | `asyncHandler(attributeSetController.addAttributeToSet)`       | —                                                                                                            |
| DELETE | `/business/attribute-sets/:id/attributes/:attributeId`            | `asyncHandler(attributeSetController.removeAttributeFromSet)`  | —                                                                                                            |
| POST   | `/business/attribute-sets/:id/attributes/reorder`                 | `asyncHandler(attributeSetController.reorderAttributes)`       | —                                                                                                            |
| GET    | `/business/attributes`                                            | `isOrganizationLoggedIn`                                       | List all attributes                                                                                          |
| POST   | `/business/attributes`                                            | `isOrganizationLoggedIn`                                       | Create attribute                                                                                             |
| GET    | `/business/attributes`                                            | `asyncHandler(attributeController.listAttributes)`             | —                                                                                                            |
| POST   | `/business/attributes`                                            | `asyncHandler(attributeController.createAttribute)`            | —                                                                                                            |
| GET    | `/business/attributes/:id`                                        | `isOrganizationLoggedIn`                                       | Get attribute by ID                                                                                          |
| PUT    | `/business/attributes/:id`                                        | `isOrganizationLoggedIn`                                       | Update attribute                                                                                             |
| DELETE | `/business/attributes/:id`                                        | `isOrganizationLoggedIn`                                       | Delete attribute                                                                                             |
| GET    | `/business/attributes/:id`                                        | `asyncHandler(attributeController.getAttribute)`               | —                                                                                                            |
| PUT    | `/business/attributes/:id`                                        | `asyncHandler(attributeController.updateAttribute)`            | —                                                                                                            |
| DELETE | `/business/attributes/:id`                                        | `asyncHandler(attributeController.deleteAttribute)`            | —                                                                                                            |
| GET    | `/business/attributes/:id/values`                                 | `isOrganizationLoggedIn`                                       | Get attribute values                                                                                         |
| POST   | `/business/attributes/:id/values`                                 | `isOrganizationLoggedIn`                                       | Add attribute value                                                                                          |
| GET    | `/business/attributes/:id/values`                                 | `asyncHandler(attributeController.getAttributeValues)`         | Attribute Values                                                                                             |
| POST   | `/business/attributes/:id/values`                                 | `asyncHandler(attributeController.addAttributeValue)`          | —                                                                                                            |
| DELETE | `/business/attributes/:id/values/:valueId`                        | `isOrganizationLoggedIn`                                       | Remove attribute value                                                                                       |
| DELETE | `/business/attributes/:id/values/:valueId`                        | `asyncHandler(attributeController.removeAttributeValue)`       | —                                                                                                            |
| GET    | `/business/attributes/code/:code`                                 | `isOrganizationLoggedIn`                                       | Get attribute by code                                                                                        |
| GET    | `/business/attributes/code/:code`                                 | `asyncHandler(attributeController.getAttributeByCode)`         | —                                                                                                            |
| GET    | `/business/attributes/group/:groupId`                             | `asyncHandler(attributeController.listAttributesByGroup)`      | —                                                                                                            |
| GET    | `/business/bundles`                                               | `asyncHandler(getBundles)`                                     | —                                                                                                            |
| POST   | `/business/bundles`                                               | `asyncHandler(createBundle)`                                   | —                                                                                                            |
| GET    | `/business/bundles/:id`                                           | `asyncHandler(getBundle)`                                      | —                                                                                                            |
| PUT    | `/business/bundles/:id`                                           | `asyncHandler(updateBundle)`                                   | —                                                                                                            |
| DELETE | `/business/bundles/:id`                                           | `asyncHandler(deleteBundle)`                                   | —                                                                                                            |
| POST   | `/business/bundles/:id/items`                                     | `asyncHandler(addBundleItem)`                                  | —                                                                                                            |
| PUT    | `/business/bundles/:id/items/:itemId`                             | `asyncHandler(updateBundleItem)`                               | —                                                                                                            |
| DELETE | `/business/bundles/:id/items/:itemId`                             | `asyncHandler(deleteBundleItem)`                               | —                                                                                                            |
| GET    | `/business/categories`                                            | `asyncHandler(listCategories)`                                 | —                                                                                                            |
| POST   | `/business/categories`                                            | `asyncHandler(createCategory)`                                 | —                                                                                                            |
| GET    | `/business/categories/:id`                                        | `asyncHandler(getCategory)`                                    | —                                                                                                            |
| PUT    | `/business/categories/:id`                                        | `asyncHandler(updateCategory)`                                 | —                                                                                                            |
| DELETE | `/business/categories/:id`                                        | `asyncHandler(deleteCategory)`                                 | —                                                                                                            |
| GET    | `/business/categories/:id/children`                               | `asyncHandler(getCategoryChildren)`                            | —                                                                                                            |
| GET    | `/business/categories/root`                                       | `asyncHandler(getRootCategories)`                              | —                                                                                                            |
| GET    | `/business/categories/slug/:slug`                                 | `asyncHandler(getCategoryBySlug)`                              | —                                                                                                            |
| PUT    | `/business/downloads/:downloadId`                                 | `asyncHandler(updateDownload)`                                 | —                                                                                                            |
| DELETE | `/business/downloads/:downloadId`                                 | `asyncHandler(deleteDownload)`                                 | —                                                                                                            |
| GET    | `/business/product-types`                                         | `isOrganizationLoggedIn`                                       | List all product types                                                                                       |
| POST   | `/business/product-types`                                         | `isOrganizationLoggedIn`                                       | Create product type                                                                                          |
| GET    | `/business/product-types`                                         | `asyncHandler(productTypeController.listProductTypes)`         | —                                                                                                            |
| POST   | `/business/product-types`                                         | `asyncHandler(productTypeController.createProductType)`        | —                                                                                                            |
| GET    | `/business/product-types/:id`                                     | `isOrganizationLoggedIn`                                       | Get product type by ID                                                                                       |
| PUT    | `/business/product-types/:id`                                     | `isOrganizationLoggedIn`                                       | Update product type                                                                                          |
| DELETE | `/business/product-types/:id`                                     | `isOrganizationLoggedIn`                                       | Delete product type                                                                                          |
| GET    | `/business/product-types/:id`                                     | `asyncHandler(productTypeController.getProductType)`           | —                                                                                                            |
| PUT    | `/business/product-types/:id`                                     | `asyncHandler(productTypeController.updateProductType)`        | —                                                                                                            |
| DELETE | `/business/product-types/:id`                                     | `asyncHandler(productTypeController.deleteProductType)`        | —                                                                                                            |
| GET    | `/business/product-types/:id/attributes`                          | `isOrganizationLoggedIn`                                       | Get attributes for a product type                                                                            |
| GET    | `/business/product-types/:id/attributes`                          | `asyncHandler(productTypeController.getProductTypeAttributes)` | —                                                                                                            |
| GET    | `/business/product-types/slug/:slug`                              | `isOrganizationLoggedIn`                                       | Get product type by slug                                                                                     |
| GET    | `/business/product-types/slug/:slug`                              | `asyncHandler(productTypeController.getProductTypeBySlug)`     | —                                                                                                            |
| GET    | `/business/products`                                              | `asyncHandler(listProducts)`                                   | List all products GET /business/products                                                                     |
| POST   | `/business/products`                                              | `asyncHandler(createProduct)`                                  | Create a new product POST /business/products                                                                 |
| GET    | `/business/products/:productId`                                   | `asyncHandler(getProduct)`                                     | Get product details GET /business/products/:productId                                                        |
| PUT    | `/business/products/:productId`                                   | `asyncHandler(updateProduct)`                                  | Update a product PUT /business/products/:productId                                                           |
| DELETE | `/business/products/:productId`                                   | `asyncHandler(deleteProduct)`                                  | Delete a product DELETE /business/products/:productId                                                        |
| POST   | `/business/products/:productId/apply-attribute-set`               | `asyncHandler(applyAttributeSet)`                              | —                                                                                                            |
| GET    | `/business/products/:productId/attributes`                        | `isOrganizationLoggedIn`                                       | Get product attributes                                                                                       |
| POST   | `/business/products/:productId/attributes`                        | `isOrganizationLoggedIn`                                       | Set single product attribute                                                                                 |
| PUT    | `/business/products/:productId/attributes`                        | `isOrganizationLoggedIn`                                       | Set multiple product attributes                                                                              |
| GET    | `/business/products/:productId/attributes`                        | `asyncHandler(attributeController.getProductAttributes)`       | Product Attributes                                                                                           |
| POST   | `/business/products/:productId/attributes`                        | `asyncHandler(attributeController.setProductAttribute)`        | —                                                                                                            |
| PUT    | `/business/products/:productId/attributes`                        | `asyncHandler(attributeController.setProductAttributes)`       | —                                                                                                            |
| DELETE | `/business/products/:productId/attributes/:attributeId`           | `isOrganizationLoggedIn`                                       | Remove product attribute                                                                                     |
| DELETE | `/business/products/:productId/attributes/:attributeId`           | `asyncHandler(attributeController.removeProductAttribute)`     | —                                                                                                            |
| POST   | `/business/products/:productId/configure`                         | `asyncHandler(configureVariant)`                               | —                                                                                                            |
| GET    | `/business/products/:productId/downloads`                         | `asyncHandler(listDownloads)`                                  | —                                                                                                            |
| POST   | `/business/products/:productId/downloads`                         | `asyncHandler(createDownload)`                                 | —                                                                                                            |
| GET    | `/business/products/:productId/grouped-children`                  | `asyncHandler(listGroupedChildren)`                            | —                                                                                                            |
| GET    | `/business/products/:productId/images`                            | `asyncHandler(getProductImages)`                               | —                                                                                                            |
| POST   | `/business/products/:productId/images`                            | `asyncHandler(addProductImage)`                                | —                                                                                                            |
| PUT    | `/business/products/:productId/images/:imageId`                   | `asyncHandler(updateProductImage)`                             | —                                                                                                            |
| DELETE | `/business/products/:productId/images/:imageId`                   | `asyncHandler(deleteProductImage)`                             | —                                                                                                            |
| POST   | `/business/products/:productId/images/reorder`                    | `asyncHandler(reorderProductImages)`                           | —                                                                                                            |
| POST   | `/business/products/:productId/publish`                           | `asyncHandler(publishProduct)`                                 | Publish a product POST /business/products/:productId/publish                                                 |
| GET    | `/business/products/:productId/qa`                                | `asyncHandler(listProductQa)`                                  | —                                                                                                            |
| PATCH  | `/business/products/:productId/qa/:qaId/status`                   | `asyncHandler(updateQaStatus)`                                 | —                                                                                                            |
| GET    | `/business/products/:productId/relationships`                     | `asyncHandler(listRelationships)`                              | —                                                                                                            |
| POST   | `/business/products/:productId/relationships`                     | `asyncHandler(createRelationship)`                             | —                                                                                                            |
| PUT    | `/business/products/:productId/relationships/reorder`             | `asyncHandler(reorderRelationships)`                           | —                                                                                                            |
| GET    | `/business/products/:productId/reviews/media`                     | `asyncHandler(listReviewMedia)`                                | —                                                                                                            |
| DELETE | `/business/products/:productId/reviews/media/:mediaId`            | `asyncHandler(deleteReviewMedia)`                              | —                                                                                                            |
| GET    | `/business/products/:productId/similar`                           | `asyncHandler(productSearchController.findSimilar)`            | Find similar products                                                                                        |
| PUT    | `/business/products/:productId/status`                            | `asyncHandler(updateProductStatus)`                            | Update product status PUT /business/products/:productId/status                                               |
| GET    | `/business/products/:productId/store-availability`                | `asyncHandler(getProductStoreAvailability)`                    | Get product store availability GET /business/products/:productId/store-availability                          |
| POST   | `/business/products/:productId/unpublish`                         | `asyncHandler(unpublishProduct)`                               | Unpublish a product POST /business/products/:productId/unpublish                                             |
| GET    | `/business/products/:productId/variant-matrix`                    | `asyncHandler(getVariantMatrix)`                               | —                                                                                                            |
| GET    | `/business/products/:productId/variants`                          | `asyncHandler(getProductVariants)`                             | —                                                                                                            |
| POST   | `/business/products/:productId/variants`                          | `asyncHandler(createProductVariant)`                           | —                                                                                                            |
| GET    | `/business/products/:productId/variants/:variantId`               | `asyncHandler(getProductVariant)`                              | —                                                                                                            |
| PUT    | `/business/products/:productId/variants/:variantId`               | `asyncHandler(updateProductVariant)`                           | —                                                                                                            |
| DELETE | `/business/products/:productId/variants/:variantId`               | `asyncHandler(deleteProductVariant)`                           | —                                                                                                            |
| PUT    | `/business/products/:productId/visibility`                        | `asyncHandler(updateProductVisibility)`                        | Update product visibility PUT /business/products/:productId/visibility                                       |
| GET    | `/business/products/barcode/:barcode`                             | `asyncHandler(findByBarcode)`                                  | Find product by variant barcode GET /business/products/barcode/:barcode                                      |
| GET    | `/business/products/by-attribute/:code/:value`                    | `asyncHandler(productSearchController.findByAttribute)`        | Find products by attribute                                                                                   |
| DELETE | `/business/products/relationships/:relationshipId`                | `asyncHandler(deleteRelationship)`                             | G6: kept under the /products topic prefix (was /business/relationships/:id)                                  |
| GET    | `/business/products/search`                                       | `asyncHandler(productSearchController.search)`                 | Search products with filters and facets                                                                      |
| POST   | `/business/products/search`                                       | `asyncHandler(productSearchController.searchPost)`             | —                                                                                                            |
| GET    | `/business/products/search/suggestions`                           | `asyncHandler(productSearchController.getSuggestions)`         | Get search suggestions for autocomplete                                                                      |
| GET    | `/business/products/variants/:variantId`                          | `asyncHandler(getProductVariant)`                              | Flat variant routes — must be before /:productId to avoid collision                                          |
| PUT    | `/business/products/variants/:variantId`                          | `asyncHandler(updateProductVariant)`                           | —                                                                                                            |
| DELETE | `/business/products/variants/:variantId`                          | `asyncHandler(deleteProductVariant)`                           | —                                                                                                            |
| PATCH  | `/business/products/variants/:variantId/inventory`                | `asyncHandler(updateVariantInventory)`                         | —                                                                                                            |
| GET    | `/business/reviews`                                               | `asyncHandler(listReviews)`                                    | —                                                                                                            |
| GET    | `/business/reviews/:reviewId`                                     | `asyncHandler(getReview)`                                      | —                                                                                                            |
| DELETE | `/business/reviews/:reviewId`                                     | `asyncHandler(deleteReview)`                                   | —                                                                                                            |
| PUT    | `/business/reviews/:reviewId/approve`                             | `asyncHandler(approveReview)`                                  | —                                                                                                            |
| PUT    | `/business/reviews/:reviewId/reject`                              | `asyncHandler(rejectReview)`                                   | —                                                                                                            |
| POST   | `/business/reviews/:reviewId/respond`                             | `asyncHandler(respondToReview)`                                | —                                                                                                            |
| GET    | `/customer/categories`                                            | `asyncHandler(listCategories)`                                 | List all active categories GET /customer/categories Query params: ?featured=true \| ?menu=true \| ?root=true |
| GET    | `/customer/categories/:categoryId/children`                       | `asyncHandler(getCategoryChildren)`                            | Get subcategories of a parent category GET /customer/categories/:categoryId/children                         |
| GET    | `/customer/categories/:identifier`                                | `asyncHandler(getCategory)`                                    | Get category by ID or slug GET /customer/categories/:identifier                                              |
| GET    | `/customer/products`                                              | `asyncHandler(listProducts)`                                   | List products GET /products                                                                                  |
| GET    | `/customer/products/:identifier`                                  | `asyncHandler(getProduct)`                                     | Get product by ID or slug GET /products/:identifier                                                          |
| GET    | `/customer/products/:productId/availability`                      | `asyncHandler(getProductAvailability)`                         | Get product availability GET /products/:productId/availability                                               |
| POST   | `/customer/products/:productId/configure`                         | `asyncHandler(configureVariant)`                               | —                                                                                                            |
| GET    | `/customer/products/:productId/downloads`                         | `asyncHandler(getProductDownloads)`                            | —                                                                                                            |
| GET    | `/customer/products/:productId/qa`                                | `asyncHandler(listProductQaCustomer)`                          | —                                                                                                            |
| POST   | `/customer/products/:productId/qa`                                | `asyncHandler(submitProductQa)`                                | —                                                                                                            |
| GET    | `/customer/products/:productId/related`                           | `asyncHandler(getRelatedProducts)`                             | Get related products GET /products/:productId/related                                                        |
| GET    | `/customer/products/:productId/reviews`                           | `asyncHandler(getProductReviews)`                              | —                                                                                                            |
| POST   | `/customer/products/:productId/reviews`                           | `optionalCustomerAuth`                                         | —                                                                                                            |
| POST   | `/customer/products/:productId/reviews/:reviewId/vote`            | `isCustomerLoggedIn`                                           | —                                                                                                            |
| GET    | `/customer/products/:productId/similar`                           | `asyncHandler(productSearchController.findSimilar)`            | Find similar products GET /customer/products/:productId/similar                                              |
| GET    | `/customer/products/barcode/:barcode`                             | `asyncHandler(findByBarcode)`                                  | Find product by variant barcode GET /customer/products/barcode/:barcode                                      |
| GET    | `/customer/products/bundles`                                      | `asyncHandler(getActiveBundles)`                               | —                                                                                                            |
| GET    | `/customer/products/bundles/:id`                                  | `asyncHandler(getBundleDetails)`                               | —                                                                                                            |
| POST   | `/customer/products/bundles/:id/calculate`                        | `asyncHandler(calculateBundlePrice)`                           | —                                                                                                            |
| GET    | `/customer/products/bundles/product/:productId`                   | `asyncHandler(getBundleByProduct)`                             | —                                                                                                            |
| GET    | `/customer/products/by-attribute/:code/:value`                    | `asyncHandler(productSearchController.findByAttribute)`        | Find products by attribute GET /customer/products/by-attribute/:code/:value                                  |
| GET    | `/customer/products/category/:categoryId`                         | `asyncHandler(getProductsByCategory)`                          | Get products by category GET /products/category/:categoryId                                                  |
| GET    | `/customer/products/featured`                                     | `asyncHandler(getFeaturedProducts)`                            | Get featured products GET /products/featured                                                                 |
| GET    | `/customer/products/search`                                       | `asyncHandler(productSearchController.search)`                 | Search products with advanced filters and facets GET /customer/products/search                               |
| POST   | `/customer/products/search`                                       | `asyncHandler(productSearchController.searchPost)`             | Search products (POST for complex queries) POST /customer/products/search                                    |
| GET    | `/customer/products/search/suggestions`                           | `asyncHandler(productSearchController.getSuggestions)`         | Get search suggestions for autocomplete GET /customer/products/search/suggestions                            |
| POST   | `/customer/reviews/:reviewId/helpful`                             | `optionalCustomerAuth`                                         | —                                                                                                            |
| POST   | `/customer/reviews/:reviewId/report`                              | `optionalCustomerAuth`                                         | —                                                                                                            |

<!-- GENERATED:ENDPOINTS:END -->
