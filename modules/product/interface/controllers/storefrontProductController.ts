import { jsonResponse, redirectResponse, sendResponse, setHeader } from 'libs/apiResponse';
/**
 * Storefront Product Controller
 * Handles product listing, detail, and search for customers
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import {
  listProductsUseCase,
  getProductUseCase,
  manageBrandsUseCase,
  getProductCardsUseCase,
  manageProductRelationshipsUseCase,
  recordProductViewUseCase,
} from '../../application/useCases/wired';
import { ListProductsCommand } from '../../application/useCases/ListProducts';
import { GetProductCommand } from '../../application/useCases/GetProduct';
import { GetProductCardsCommand } from '../../application/useCases/GetProductCards';
import { RecordProductViewCommand } from '../../application/useCases/RecordProductView';
import { storefrontRecommendationPort } from '../../application/wired';
import { logger } from '../../../../libs/logger';
import { parsePagination } from 'libs/validation';

// ============================================================================
// Store context helper — reads from res.locals (set by storeResolutionMiddleware)
// ============================================================================

interface StoreContext {
  storeId: string;
  storeSlug: string;
  currency: string;
  locale: string;
  region: string;
  priceDisplayMode: 'inclusive_tax' | 'exclusive_tax';
}

function getStoreContext(res: HttpResponse): StoreContext {
  const settings = (res.locals.store as { settings?: Record<string, unknown> } | null)?.settings;
  const priceDisplayMode = (settings?.priceDisplayMode as 'inclusive_tax' | 'exclusive_tax' | undefined) || 'exclusive_tax';
  return {
    storeId: (res.locals.storeId as string) || '',
    storeSlug: (res.locals.storeSlug as string) || 'us',
    currency: (res.locals.currency as string) || 'USD',
    locale: (res.locals.locale as string) || 'en-US',
    region: (res.locals.region as string) || 'US',
    priceDisplayMode,
  };
}

// ============================================================================
// Assortment constraint — res.locals.assortmentFilter is populated by
// web/storefront/assortmentMiddleware (null/absent = unconstrained catalog)
// ============================================================================

interface AssortmentConstraint {
  includeProductIds?: string[];
  excludeProductIds?: string[];
}

/**
 * Merge the resolved store/channel assortment into listing filters.
 * Returns false when the constraint resolves to an empty sellable set —
 * callers should render an empty listing instead of querying the catalog.
 */
export function applyAssortmentConstraint(res: HttpResponse, filters: Record<string, unknown>): boolean {
  const constraint = res.locals.assortmentFilter as AssortmentConstraint | null | undefined;
  if (!constraint) return true;
  if (constraint.includeProductIds) {
    const requested = filters.productIds as string[] | undefined;
    const merged = requested ? constraint.includeProductIds.filter(id => requested.includes(id)) : constraint.includeProductIds;
    if (merged.length === 0) return false;
    filters.productIds = merged;
  }
  if (constraint.excludeProductIds?.length) {
    filters.excludeProductIds = [...((filters.excludeProductIds as string[] | undefined) ?? []), ...constraint.excludeProductIds];
  }
  return true;
}

export function emptyListing(limit: number, offset: number) {
  return { products: [] as never[], total: 0, limit, offset, hasMore: false };
}

/** PDP guard — a product outside the store/channel assortment is not sellable here. */
function isProductSellable(res: HttpResponse, productId: string): boolean {
  const constraint = res.locals.assortmentFilter as AssortmentConstraint | null | undefined;
  if (!constraint) return true;
  if (constraint.excludeProductIds?.includes(productId)) return false;
  if (constraint.includeProductIds && !constraint.includeProductIds.includes(productId)) return false;
  return true;
}

// ============================================================================
// Product Listing (PLP)
// ============================================================================

export const listProducts = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const {
    category,
    search,
    page = '1',
    limit = '12',
    sort = 'newest',
    order = 'asc',
    brand,
    size,
    colour,
    priceMin,
    priceMax,
    onSale,
    inStock,
  } = req.query;
  const storeCtx = getStoreContext(res);
  const pageNum = parseInt(page as string);
  const limitNum = parsePagination({ limit }).limit;

  const filters = buildListingFilters(req.query, storeCtx);
  const assortmentOk = applyAssortmentConstraint(res, filters);
  const command = new ListProductsCommand(filters, { limit: limitNum, offset: (pageNum - 1) * limitNum });

  const result = assortmentOk ? await listProductsUseCase.execute(command) : emptyListing(command.limit, command.offset);
  const availableBrands = await fetchAvailableBrands();

  const pagination = {
    currentPage: pageNum,
    totalPages: Math.ceil(result.total / limitNum),
    totalProducts: result.total,
    hasNext: pageNum * limitNum < result.total,
    hasPrev: pageNum > 1,
    nextUrl: `/products?${new URLSearchParams({ ...req.query, page: String(pageNum + 1) }).toString()}`,
  };

  // JSON response mode for AJAX infinite scroll
  if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
    jsonResponse(res, 200, {
      products: result.products.map(p => ({
        productId: p.productId,
        name: p.name,
        slug: p.slug,
        primaryImageUrl: p.primaryImageUrl,
        priceFormatted: p.priceFormatted || null,
        brandName: p.brandName || null,
      })),
      total: result.total,
      pagination,
    });
    return;
  }

  const isCategory = category && category !== 'all';
  storefrontRespond(req, res, 'product/plp', {
    pageName: isCategory ? `Category: ${category}` : 'All Products',
    products: result.products,
    totalProducts: result.total,
    currentCategory: null,
    categoryName: isCategory ? (category as string) : null,
    categorySlug: isCategory ? (category as string) : null,
    pagination,
    filters: { category, search, sort, order, brand, size, colour, priceMin, priceMax, onSale, inStock },
    availableBrands,
    storeContext: storeCtx,
  });
};

/** Filters scoped to the current store. */
function buildListingFilters(query: HttpRequest['query'], storeCtx: ReturnType<typeof getStoreContext>): Record<string, unknown> {
  const { category, search, brand, priceMin, priceMax, onSale } = query;
  const filters: Record<string, unknown> = {};
  if (storeCtx.storeId) filters.storeId = storeCtx.storeId;
  if (category && category !== 'all') filters.search = category as string;
  if (search) filters.search = search as string;
  if (brand) filters.brandId = brand as string;
  if (priceMin) filters.priceMinCents = Math.round(parseFloat(priceMin as string) * 100);
  if (priceMax) filters.priceMaxCents = Math.round(parseFloat(priceMax as string) * 100);
  if (onSale === 'true') filters.onSale = true;
  return filters;
}

/** Available brands for the filter sidebar — optional, failures return []. */
async function fetchAvailableBrands(): Promise<{ brandId: string; name: string; slug: string }[]> {
  try {
    const brandsResult = await manageBrandsUseCase.findAll({ organizationId: undefined, status: 'active' });
    return brandsResult.data.map(b => ({ brandId: b.brandId, name: b.name, slug: b.slug }));
  } catch {
    return [];
  }
}

// ============================================================================
// Product Detail (PDP)
// ============================================================================

export const getProduct = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { _categorySlug, productId } = req.params;
  const storeCtx = getStoreContext(res);

  const command = new GetProductCommand(productId);
  const useCase = getProductUseCase;
  const product = await useCase.execute(command);

  if (!product || !isProductSellable(res, productId)) {
    storefrontRespond(req, res, '404', {
      pageName: 'Product Not Found',
      user: req.user,
    });
    return;
  }

  // Emit product.viewed for analytics / tracking / recommendation consumers.
  // Fire-and-forget: a tracking failure must never break the PDP render.
  recordProductViewUseCase
    .execute(
      new RecordProductViewCommand(product.productId, {
        customerId:
          (req.user as { customerId?: string; id?: string } | undefined)?.customerId ?? (req.user as { id?: string } | undefined)?.id,
        sessionId: (req as unknown as { sessionID?: string }).sessionID,
        organizationId: product.organizationId,
        storeId: storeCtx.storeId || undefined,
      }),
    )
    .catch(err => logger.debug('product.viewed emission failed', { productId: product.productId, error: err }));

  // Recommendation module slots (registry-gated inside the port — returns
  // [] when disabled). Fall back to curated links + category heuristics.
  const recommendationContext = {
    organizationId: product.organizationId,
    storeId: storeCtx.storeId || undefined,
    currencyCode: storeCtx.currency,
  };
  let relatedProducts = await storefrontRecommendationPort.getForPlacement('pdpAlsoLike', [product.productId], recommendationContext, 4);
  let complementaryProducts = await storefrontRecommendationPort.getForPlacement(
    'pdpBoughtWith',
    [product.productId],
    recommendationContext,
    4,
  );

  // Related products fallback: curated 'related' links first, primary-category
  // fallback when none exist (findRelated handles both).
  if (relatedProducts.length === 0) {
    const relatedEntities = await getProductUseCase.findRelated(product.productId, 4).catch(() => []);
    relatedProducts = await getProductCardsUseCase
      .execute(
        new GetProductCardsCommand(
          relatedEntities.map(p => p.productId),
          storeCtx.currency,
        ),
      )
      .catch(() => []);
  }

  // Complementary fallback ("Complete the look"): curated accessory /
  // cross_sell links from product setup.
  if (complementaryProducts.length === 0) {
    try {
      const [accessories, crossSells] = await Promise.all([
        manageProductRelationshipsUseCase.listForProduct(product.productId, 'accessory'),
        manageProductRelationshipsUseCase.listForProduct(product.productId, 'cross_sell'),
      ]);
      const ids = [...accessories, ...crossSells].map(r => r.relatedProductId).filter((id): id is string => !!id);
      if (ids.length > 0) {
        complementaryProducts = (await getProductCardsUseCase.execute(new GetProductCardsCommand(ids, storeCtx.currency)))
          .filter(c => c.status === 'active')
          .slice(0, 4);
      }
    } catch {
      // Complementary products are optional
    }
  }

  storefrontRespond(req, res, 'product/pdp', {
    pageName: product.name,
    product,
    relatedProducts,
    complementaryProducts,
    storeContext: storeCtx,
  });
};

// ============================================================================
// Category Products
// ============================================================================

export const getCategoryProducts = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { categorySlug } = req.params;
  const { page = '1', limit = '12', sort = 'newest', order = 'asc', brand, size, colour, priceMin, priceMax, onSale, inStock } = req.query;
  const storeCtx = getStoreContext(res);

  // Build filters — scope to current store
  const filters: Record<string, unknown> = { search: categorySlug as string };
  if (storeCtx.storeId) {
    filters.storeId = storeCtx.storeId;
  }
  if (brand) {
    filters.brandId = brand as string;
  }
  if (priceMin) {
    filters.priceMinCents = Math.round(parseFloat(priceMin as string) * 100);
  }
  if (priceMax) {
    filters.priceMaxCents = Math.round(parseFloat(priceMax as string) * 100);
  }
  if (onSale === 'true') {
    filters.onSale = true;
  }

  const assortmentOk = applyAssortmentConstraint(res, filters);
  const command = new ListProductsCommand(filters, {
    limit: parsePagination({ limit }).limit,
    offset: (parseInt(page as string) - 1) * parsePagination({ limit }).limit,
  });

  const useCase = listProductsUseCase;
  const result = assortmentOk ? await useCase.execute(command) : emptyListing(command.limit, command.offset);

  // Fetch available brands for filter sidebar
  let availableBrands: { brandId: string; name: string; slug: string }[] = [];
  try {
    const brandsResult = await manageBrandsUseCase.findAll({ organizationId: undefined, status: 'active' });
    availableBrands = brandsResult.data.map(b => ({ brandId: b.brandId, name: b.name, slug: b.slug }));
  } catch {
    // Brands are optional — continue without them
  }

  const pagination = {
    currentPage: parseInt(page as string),
    totalPages: Math.ceil(result.total / parsePagination({ limit }).limit),
    totalProducts: result.total,
    hasNext: parseInt(page as string) * parsePagination({ limit }).limit < result.total,
    hasPrev: parseInt(page as string) > 1,
    nextUrl: `/categories/${categorySlug}?${new URLSearchParams({ ...req.query, page: String(parseInt(page as string) + 1) }).toString()}`,
  };

  // JSON response mode for AJAX infinite scroll
  if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
    jsonResponse(res, 200, {
      products: result.products.map(p => ({
        productId: p.productId,
        name: p.name,
        slug: p.slug,
        primaryImageUrl: p.primaryImageUrl,
        priceFormatted: p.priceFormatted || null,
        brandName: p.brandName || null,
      })),
      total: result.total,
      pagination,
    });
    return;
  }

  storefrontRespond(req, res, 'product/plp', {
    pageName: `Category: ${categorySlug}`,
    products: result.products,
    totalProducts: result.total,
    currentCategory: null,
    categoryName: categorySlug,
    categorySlug,
    pagination,
    filters: { category: categorySlug, sort, order, brand, size, colour, priceMin, priceMax, onSale, inStock },
    availableBrands,
    storeContext: storeCtx,
  });
};

// ============================================================================
// Search Products
// ============================================================================

export const searchProducts = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { q: search, page = '1', limit = '12', sort = 'relevance', brand, size, colour, priceMin, priceMax, onSale, inStock } = req.query;
  const storeCtx = getStoreContext(res);

  if (!search || (search as string).trim().length < 2) {
    return redirectResponse(res, '/');
  }

  // Build filters — scope to current store
  const filters: Record<string, unknown> = { search: search as string };
  if (storeCtx.storeId) {
    filters.storeId = storeCtx.storeId;
  }
  if (brand) {
    filters.brandId = brand as string;
  }
  if (priceMin) {
    filters.priceMinCents = Math.round(parseFloat(priceMin as string) * 100);
  }
  if (priceMax) {
    filters.priceMaxCents = Math.round(parseFloat(priceMax as string) * 100);
  }
  if (onSale === 'true') {
    filters.onSale = true;
  }

  const assortmentOk = applyAssortmentConstraint(res, filters);
  const command = new ListProductsCommand(filters, {
    limit: parsePagination({ limit }).limit,
    offset: (parseInt(page as string) - 1) * parsePagination({ limit }).limit,
  });

  const useCase = listProductsUseCase;
  const result = assortmentOk ? await useCase.execute(command) : emptyListing(command.limit, command.offset);

  // Fetch available brands for filter sidebar
  let availableBrands: { brandId: string; name: string; slug: string }[] = [];
  try {
    const brandsResult = await manageBrandsUseCase.findAll({ organizationId: undefined, status: 'active' });
    availableBrands = brandsResult.data.map(b => ({ brandId: b.brandId, name: b.name, slug: b.slug }));
  } catch {
    // Brands are optional — continue without them
  }

  storefrontRespond(req, res, 'search/search', {
    pageName: `Search Results for "${search}"`,
    products: result.products,
    totalProducts: result.total,
    pagination: {
      currentPage: parseInt(page as string),
      totalPages: Math.ceil(result.total / parsePagination({ limit }).limit),
      totalProducts: result.total,
      hasNext: parseInt(page as string) * parsePagination({ limit }).limit < result.total,
      hasPrev: parseInt(page as string) > 1,
    },
    filters: { search, sort, brand, size, colour, priceMin, priceMax, onSale, inStock },
    availableBrands,
    searchQuery: search,
    storeContext: storeCtx,
  });
};

// ============================================================================
// Search Autocomplete (JSON API)
// ============================================================================

export const searchAutocomplete = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { q: search } = req.query;
  const storeCtx = getStoreContext(res);

  if (!search || (search as string).trim().length < 2) {
    jsonResponse(res, 200, { products: [], brands: [], categories: [], total: 0 });
    return;
  }

  // Product suggestions
  const filters: Record<string, unknown> = { search: search as string };
  if (storeCtx.storeId) {
    filters.storeId = storeCtx.storeId;
  }
  const assortmentOk = applyAssortmentConstraint(res, filters);
  const command = new ListProductsCommand(filters, { limit: 5 });
  const result = assortmentOk ? await listProductsUseCase.execute(command) : emptyListing(command.limit, command.offset);

  const products = (result.products || []).map(p => ({
    productId: p.productId,
    name: p.name,
    slug: p.slug,
    primaryImageUrl: p.primaryImageUrl,
    brandName: p.brandName,
    categorySlug: p.categorySlug,
  }));

  // Brand suggestions
  let brands: { name: string; slug: string }[] = [];
  try {
    const brandsResult = await manageBrandsUseCase.findAll({ search: search as string });
    brands = brandsResult.data.slice(0, 3).map(b => ({ name: b.name, slug: b.slug }));
  } catch {
    // Brands are optional
  }

  // Category suggestions (from res.locals.categories, set by storefrontRespond)
  const allCategories = (res.locals.categories || []) as { name: string; slug: string; title?: string }[];
  const searchLower = (search as string).toLowerCase();
  const categories = allCategories
    .filter(c => (c.name || c.title || '').toLowerCase().includes(searchLower))
    .slice(0, 3)
    .map(c => ({ name: c.name || c.title || '', slug: c.slug }));

  jsonResponse(res, 200, {
    products,
    brands,
    categories,
    total: result.total,
  });
};

// ============================================================================
// Sitemap Generation
// ============================================================================

export const generateSitemap = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const urls: { loc: string; lastmod?: string; changefreq: string; priority: string }[] = [];

  // Static pages
  urls.push({ loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' });
  urls.push({ loc: `${baseUrl}/products`, changefreq: 'daily', priority: '0.9' });
  urls.push({ loc: `${baseUrl}/brands`, changefreq: 'weekly', priority: '0.8' });
  urls.push({ loc: `${baseUrl}/search`, changefreq: 'weekly', priority: '0.6' });

  // Products
  try {
    const productCommand = new ListProductsCommand({}, { limit: 1000 });
    const productResult = await listProductsUseCase.execute(productCommand);
    (productResult.products || []).forEach(p => {
      urls.push({
        loc: `${baseUrl}/products/${p.categorySlug || 'all'}/${p.productId}`,
        lastmod: p.updatedAt || undefined,
        changefreq: 'weekly',
        priority: '0.7',
      });
    });
  } catch {
    // Products are optional
  }

  // Brands
  try {
    const brandsResult = await manageBrandsUseCase.findAll({ organizationId: undefined, status: 'active' });
    brandsResult.data.forEach(b => {
      urls.push({
        loc: `${baseUrl}/brands/${b.slug}`,
        changefreq: 'monthly',
        priority: '0.6',
      });
    });
  } catch {
    // Brands are optional
  }

  // Categories (from res.locals)
  const categories = (res.locals.categories || []) as { slug: string }[];
  categories.forEach(c => {
    if (c.slug) {
      urls.push({
        loc: `${baseUrl}/products/category/${c.slug}`,
        changefreq: 'weekly',
        priority: '0.7',
      });
    }
  });

  // Build XML
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    u => `  <url>
    <loc>${u.loc}</loc>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;

  setHeader(res, 'Content-Type', 'application/xml');
  sendResponse(res, 200, xml);
};
