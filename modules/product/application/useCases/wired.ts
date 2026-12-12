import productRepo from '../../infrastructure/repositories/ProductRepository';
import productTypeRepo from '../../infrastructure/repositories/ProductTypeRepository';
import productVariantRepo from '../../infrastructure/repositories/ProductVariantRepository';
import productQaRepo from '../../infrastructure/repositories/productQaRepo';
import productQaAnswerRepo from '../../infrastructure/repositories/productQaAnswerRepo';
import productCategoryRepo from '../../infrastructure/repositories/productCategoryRepo';
import productToCategoryRepo from '../../infrastructure/repositories/productToCategoryRepo';
import productTagRepo from '../../infrastructure/repositories/productTagRepo';
import categoryRepo from '../../infrastructure/repositories/categoryRepo';
import productReviewRepo from '../../infrastructure/repositories/productReviewRepo';
import productReviewMediaRepo from '../../infrastructure/repositories/productReviewMediaRepo';
import productReviewVoteRepo from '../../infrastructure/repositories/productReviewVoteRepo';

import { DynamicAttributeRepository } from '../../infrastructure/repositories/DynamicAttributeRepository';
import { ProductAttributeSetRepository } from '../../infrastructure/repositories/ProductAttributeSetRepository';
import brandRepo from '../../infrastructure/repositories/brandRepo';
import productAttributeRepository from '../../infrastructure/repositories/ProductAttributeRepository';
import type { DynamicAttributePort } from '../../domain/repositories/ProductCatalogPorts';
import { ProductPricingAdapter } from '../../infrastructure/acl/ProductPricingAdapter';
import productBasePriceRepo from '../../../pricing/infrastructure/repositories/productBasePriceRepo';

import { ListProductsUseCase } from './ListProducts';
import { CreateProductUseCase } from './CreateProduct';
import { GetProductUseCase } from './GetProduct';
import { UpdateProductUseCase } from './UpdateProduct';
import { DeleteProductUseCase } from './DeleteProduct';
import { UpdateProductStatusUseCase } from './UpdateProductStatus';
import { ListProductTypesUseCase } from './ListProductTypes';

import { UpdateVariantInventoryPolicyUseCase } from './UpdateVariantInventoryPolicy';
import { ManageProductQaUseCase } from './ManageProductQa';
import { ManageProductCategoriesUseCase } from './ManageProductCategories';
import { ManageProductTagsUseCase } from './ManageProductTags';
import { ManageCategoriesUseCase } from './ManageCategories';
import { ManageAttributesUseCase } from './ManageAttributes';
import { ManageAttributeGroupsUseCase } from './ManageAttributeGroups';
import { ManageAttributeOptionsUseCase } from './ManageAttributeOptions';
import { ManageBrandsUseCase } from './ManageBrands';
import { ManageProductReviewsUseCase } from './ManageProductReviews';
import { ManageReviewMediaUseCase } from './ManageReviewMedia';
import { GetReviewStatsUseCase } from './GetReviewStats';
import { VoteOnReviewUseCase } from './VoteOnReview';

import { SubmitProductQaUseCase } from './SubmitProductQa';
import { GetProductCatalogEnrichmentUseCase } from './GetProductCatalogEnrichment';
import { GetProductAttributesUseCase } from './GetProductAttributes';
import { SearchProductsUseCase } from './SearchProducts';
import productSearchService from '../../infrastructure/services/ProductSearchService';
import { CreateAttributeUseCase } from './attribute/CreateAttribute';
import { UpdateAttributeUseCase } from './attribute/UpdateAttribute';
import { AddAttributeValueUseCase } from './attribute/AddAttributeValue';
import { RemoveAttributeValueUseCase } from './attribute/RemoveAttributeValue';
import { GetAttributeValuesUseCase } from './attribute/GetAttributeValues';
import { SetProductAttributeUseCase } from './attribute/SetProductAttribute';
import { SetProductAttributesUseCase } from './attribute/SetProductAttributes';
import { GetProductAttributesUseCase as GetAssignedProductAttributesUseCase } from './attribute/GetProductAttributes';
import { RemoveProductAttributeUseCase } from './attribute/RemoveProductAttribute';
import { SearchProductsUseCase as AttributeSearchProductsUseCase } from './attribute/SearchProducts';
import { GetSearchSuggestionsUseCase } from './attribute/GetSearchSuggestions';
import { FindSimilarProductsUseCase } from './attribute/FindSimilarProducts';
import { FindByAttributeUseCase } from './attribute/FindByAttribute';
import { GetProductStoreAvailabilityUseCase } from './GetProductStoreAvailability';
import { GetProductCardsUseCase } from './GetProductCards';
import { ListCatalogFeaturesUseCase } from './ListCatalogFeatures';
import { RecordProductViewUseCase } from './RecordProductView';
import { CreateCatalogVariantUseCase } from './CreateCatalogVariant';
import { UpdateCatalogVariantUseCase } from './UpdateCatalogVariant';
import { GetVariantMatrixUseCase } from './GetVariantMatrix';
import { ConfigureVariantUseCase } from './ConfigureVariant';
import { ListGroupedChildrenUseCase } from './ListGroupedChildren';
import { ApplyAttributeSetUseCase } from './ApplyAttributeSet';
import catalogVariantRepo from '../../infrastructure/repositories/productVariantRepo';
import productRelationshipRepo from '../../infrastructure/repositories/productRelationshipRepo';
import productImageRepo from '../../infrastructure/repositories/productImageRepo';
import productDownloadRepo from '../../infrastructure/repositories/productDownloadRepo';
import {
  getBundle,
  getBundleItem,
  getBundleItems,
  getBundleByProductId,
  getBundles,
  getActiveBundles,
  saveBundle,
  deleteBundle,
  saveBundleItem,
  deleteBundleItem,
  calculateBundlePrice,
  setProductPricingPort,
} from '../../infrastructure/repositories/bundleRepo';
import { ManageAttributeSetsUseCase } from './ManageAttributeSets';
import { ManageBundlesUseCase } from './ManageBundles';
import { ManageProductTypesUseCase } from './ManageProductTypes';
import {
  ManageProductDownloadsUseCase,
  ManageProductImagesUseCase,
  ManageProductRelationshipsUseCase,
  ManageProductVariantsUseCase,
} from './ManageProductAssets';

const dynamicAttributeRepo: DynamicAttributePort = new DynamicAttributeRepository();
const attributeSetRepo = new ProductAttributeSetRepository();

// Pricing is owned by the pricing module — product consumes it through this
// consumer-owned port + ACL adapter (integer cents across the boundary).
export const productPricingPort = new ProductPricingAdapter(productBasePriceRepo);
setProductPricingPort(productPricingPort);

export const listProductsUseCase = new ListProductsUseCase(productRepo, productPricingPort);
export const createProductUseCase = new CreateProductUseCase(productRepo, attributeSetRepo, dynamicAttributeRepo, productPricingPort);
export const getProductUseCase = new GetProductUseCase(productRepo, productPricingPort);
export const updateProductUseCase = new UpdateProductUseCase(productRepo, productPricingPort);
export const deleteProductUseCase = new DeleteProductUseCase(productRepo);
export const updateProductStatusUseCase = new UpdateProductStatusUseCase(productRepo);
export const listProductTypesUseCase = new ListProductTypesUseCase(productTypeRepo);

export const updateVariantInventoryPolicyUseCase = new UpdateVariantInventoryPolicyUseCase(productVariantRepo);
export const manageProductQaUseCase = new ManageProductQaUseCase(productQaRepo);
export const manageProductCategoriesUseCase = new ManageProductCategoriesUseCase(productCategoryRepo);
export const manageProductTagsUseCase = new ManageProductTagsUseCase(productTagRepo);
export const manageCategoriesUseCase = new ManageCategoriesUseCase(categoryRepo);
export const manageAttributesUseCase = new ManageAttributesUseCase(dynamicAttributeRepo);
export const manageAttributeGroupsUseCase = new ManageAttributeGroupsUseCase(productAttributeRepository.groups);
export const manageAttributeOptionsUseCase = new ManageAttributeOptionsUseCase(productAttributeRepository.options);
export const manageBrandsUseCase = new ManageBrandsUseCase(brandRepo);
export const manageProductReviewsUseCase = new ManageProductReviewsUseCase(productReviewRepo);
export const manageReviewMediaUseCase = new ManageReviewMediaUseCase(productReviewRepo, productReviewMediaRepo);
export const getReviewStatsUseCase = new GetReviewStatsUseCase(productReviewRepo);
export const voteOnReviewUseCase = new VoteOnReviewUseCase(productReviewVoteRepo);

export const submitProductQaUseCase = new SubmitProductQaUseCase(productRepo, productQaRepo);
export const getProductCatalogEnrichmentUseCase = new GetProductCatalogEnrichmentUseCase({
  productRepo: productRepo,
  productToCategoryRepo: productToCategoryRepo,
  productCategoryRepo: productCategoryRepo,
  productTagRepo: productTagRepo,
  productQaRepo: productQaRepo,
  productQaAnswerRepo: productQaAnswerRepo,
});
export const getProductAttributesUseCase = new GetProductAttributesUseCase(dynamicAttributeRepo);
export const searchProductsUseCase = new SearchProductsUseCase(productRepo, productPricingPort);

export const createCatalogVariantUseCase = new CreateCatalogVariantUseCase(catalogVariantRepo, productPricingPort);
export const updateCatalogVariantUseCase = new UpdateCatalogVariantUseCase(catalogVariantRepo, productPricingPort);
export const getVariantMatrixUseCase = new GetVariantMatrixUseCase(productRepo, catalogVariantRepo, productPricingPort);
export const configureVariantUseCase = new ConfigureVariantUseCase(catalogVariantRepo);
export const listGroupedChildrenUseCase = new ListGroupedChildrenUseCase(productRelationshipRepo, productRepo);
export const applyAttributeSetUseCase = new ApplyAttributeSetUseCase(productRepo, attributeSetRepo, dynamicAttributeRepo);

export const createAttributeUseCase = new CreateAttributeUseCase(dynamicAttributeRepo);
export const updateAttributeUseCase = new UpdateAttributeUseCase(dynamicAttributeRepo);
export const addAttributeValueUseCase = new AddAttributeValueUseCase(dynamicAttributeRepo);
export const removeAttributeValueUseCase = new RemoveAttributeValueUseCase(dynamicAttributeRepo);
export const getAttributeValuesUseCase = new GetAttributeValuesUseCase(dynamicAttributeRepo);
export const setProductAttributeUseCase = new SetProductAttributeUseCase(dynamicAttributeRepo);
export const setProductAttributesUseCase = new SetProductAttributesUseCase(dynamicAttributeRepo);
export const getAssignedProductAttributesUseCase = new GetAssignedProductAttributesUseCase(dynamicAttributeRepo);
export const removeProductAttributeUseCase = new RemoveProductAttributeUseCase(dynamicAttributeRepo);
export const attributeSearchProductsUseCase = new AttributeSearchProductsUseCase(productSearchService);
export const getSearchSuggestionsUseCase = new GetSearchSuggestionsUseCase(productSearchService);
export const findSimilarProductsUseCase = new FindSimilarProductsUseCase(productSearchService);
export const findByAttributeUseCase = new FindByAttributeUseCase(productSearchService);

export const manageAttributeSetsUseCase = new ManageAttributeSetsUseCase(attributeSetRepo);
export const manageProductTypesUseCase = new ManageProductTypesUseCase(productTypeRepo, attributeSetRepo);
export const manageBundlesUseCase = new ManageBundlesUseCase({
  getBundle,
  getBundleItem,
  getBundleItems,
  getBundleByProductId,
  getBundles,
  getActiveBundles,
  saveBundle,
  deleteBundle,
  saveBundleItem,
  deleteBundleItem,
  calculateBundlePrice,
});
export const manageProductImagesUseCase = new ManageProductImagesUseCase(productImageRepo);
export const manageProductDownloadsUseCase = new ManageProductDownloadsUseCase(productDownloadRepo);
export const manageProductRelationshipsUseCase = new ManageProductRelationshipsUseCase(
  productRelationshipRepo,
  // Same-organization guard for relationship linking (G7).
  // undefined = product missing; null = exists but has no organization.
  {
    getOrganizationId: async (id: string) => {
      const product = await productRepo.findById(id);
      return product ? (product.organizationId ?? null) : undefined;
    },
  },
);
export const manageProductVariantsUseCase = new ManageProductVariantsUseCase(catalogVariantRepo);
export const getProductStoreAvailabilityUseCase = new GetProductStoreAvailabilityUseCase(productRepo);
export const getProductCardsUseCase = new GetProductCardsUseCase(productRepo, productPricingPort);
export const listCatalogFeaturesUseCase = new ListCatalogFeaturesUseCase(productRepo);
export const recordProductViewUseCase = new RecordProductViewUseCase();
export { GetProductCommand } from './GetProduct';
export { ListProductsCommand } from './ListProducts';
