/**
 * Storefront Brand Controller
 * Handles brand listing and brand landing pages for customers
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import { manageBrandsUseCase, listProductsUseCase } from '../../application/useCases/wired';
import { ListProductsCommand } from '../../application/useCases/ListProducts';
import { applyAssortmentConstraint, emptyListing } from './storefrontProductController';
import { parsePagination } from 'libs/validation';

// ============================================================================
// All Brands Listing
// ============================================================================

export const listBrands = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const brands = await manageBrandsUseCase.findActive();

  storefrontRespond(req, res, 'brand/index', {
    pageName: 'All Brands',
    brands,
  });
};

// ============================================================================
// Brand Landing Page
// ============================================================================

export const getBrand = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { slug } = req.params;

  const brand = await manageBrandsUseCase.findBySlug(slug);

  if (!brand) {
    storefrontRespond(req, res, '404', {
      pageName: 'Brand Not Found',
      user: req.user,
    });
    return;
  }

  // Get featured products from this brand (up to 8)
  const storeId = (res.locals.storeId as string) || undefined;
  const filters: Record<string, unknown> = {};
  if (storeId) {
    filters.storeId = storeId;
  }

  const featuredCommand = new ListProductsCommand(filters, { limit: 8 });
  const featuredResult = applyAssortmentConstraint(res, filters)
    ? await listProductsUseCase.execute(featuredCommand)
    : emptyListing(featuredCommand.limit, featuredCommand.offset);
  const products = (featuredResult.products || []).filter(p => p.brandId === brand.brandId).slice(0, 8);

  storefrontRespond(req, res, 'brand/show', {
    pageName: brand.name,
    brand,
    products,
  });
};

// ============================================================================
// Brand Products (PLP filtered by brand)
// ============================================================================

export const getBrandProducts = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { slug } = req.params;
  const { page = '1', limit = '12' } = req.query;

  const brand = await manageBrandsUseCase.findBySlug(slug);

  if (!brand) {
    storefrontRespond(req, res, '404', {
      pageName: 'Brand Not Found',
      user: req.user,
    });
    return;
  }

  const storeId = (res.locals.storeId as string) || undefined;
  const filters: Record<string, unknown> = {};
  if (storeId) {
    filters.storeId = storeId;
  }

  const assortmentOk = applyAssortmentConstraint(res, filters);
  const command = new ListProductsCommand(filters, {
    limit: parsePagination({ limit }).limit,
    offset: (parseInt(page as string) - 1) * parsePagination({ limit }).limit,
  });
  const result = assortmentOk ? await listProductsUseCase.execute(command) : emptyListing(command.limit, command.offset);
  const products = (result.products || []).filter(p => p.brandId === brand.brandId);

  storefrontRespond(req, res, 'product/plp', {
    pageName: brand.name,
    products,
    currentCategory: null,
    brand,
    pagination: {
      currentPage: parseInt(page as string),
      totalPages: Math.ceil(products.length / parsePagination({ limit }).limit),
      totalProducts: products.length,
      hasNext: parseInt(page as string) * parsePagination({ limit }).limit < products.length,
      hasPrev: parseInt(page as string) > 1,
    },
    filters: { brand: slug, sort: 'name', order: 'asc' },
  });
};
