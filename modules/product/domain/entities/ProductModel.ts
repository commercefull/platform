/**
 * Product Model — database record types.
 *
 * Record types matching the generated libs/db/types schema — declared
 * in domain so application/interface layers never import db row types.
 */

export type ProductRecord = {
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

export type ProductAttributeOptionRecord = {
  productAttributeOptionId: string;
  attributeId: string;
  value: string;
  label: string;
  position: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};
