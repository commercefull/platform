/**
 * Tax Query Repository
 * Read operations for tax data
 */

import { query, queryOne } from '../../../../libs/db';

import {
  TaxZone,
  TaxRate,
  TaxCategory,
  CustomerTaxExemption,
  AddressInput,
  TaxCalculationResult,
  LineItemTax,
  TaxExemptionStatus,
} from '../../taxTypes';
import taxNexusRepo from './taxNexusRepo';
import { getVatRegistrationsByMerchant, validateVatNumberFormat, extractCountryFromVat } from './taxVatRegistrationRepo';
import type {
  TaxRate as DbTaxRate,
  TaxZone as DbTaxZone,
  TaxCategory as DbTaxCategory,
  CustomerTaxExemption as DbCustomerTaxExemption,
} from '../../../../libs/db/types';

import { CUSTOMER_TAX_EXEMPTION_COLUMNS, TAX_CATEGORY_COLUMNS, TAX_RATE_COLUMNS, TAX_ZONE_COLUMNS } from 'libs/db/columns';
// ============================================================================
// Table Constants
// ============================================================================

/* const _TABLE = {
  TAX_CATEGORY: Table.TaxCategory,
  TAX_ZONE: Table.TaxZone,
  TAX_RATE: Table.TaxRate,
  TAX_RULE: Table.TaxRule,
  TAX_SETTINGS: Table.TaxSettings,
  TAX_CALCULATION: Table.TaxCalculation,
  TAX_CALCULATION_LINE: Table.TaxCalculationLine,
  TAX_CALCULATION_APPLIED: Table.TaxCalculationApplied,
  CUSTOMER_TAX_EXEMPTION: Table.CustomerTaxExemption,
}; */

/**
 * Repository for tax-related read operations only
 * Following the Command Query Responsibility Segregation (CQRS) pattern
 */
class TaxQueryRepo {
  // Tax Rate query methods
  async findTaxRateById(id: string): Promise<TaxRate | null> {
    const result = await queryOne<DbTaxRate>(`SELECT ${TAX_RATE_COLUMNS} FROM "taxRate" WHERE "taxRateId" = $1`, [id]);
    if (!result) return null;
    return { ...result, id: result.taxRateId, rate: Number(result.rate) } as TaxRate;
  }

  async findAllTaxRates(status?: boolean, country?: string, region?: string, limit: number = 50, offset: number = 0): Promise<TaxRate[]> {
    const params: unknown[] = [];
    let sql = `
      SELECT tr.*
      FROM "taxRate" tr
      JOIN "taxZone" tz ON tr."taxZoneId" = tz."taxZoneId"
      WHERE 1=1
    `;

    if (status !== undefined) {
      params.push(status);
      sql += ` AND tr."isActive" = $${params.length}`;
    }

    if (country) {
      params.push(JSON.stringify([country]));
      sql += ` AND tz."countries" @> $${params.length}::jsonb`;
    }

    if (region) {
      params.push(JSON.stringify([region]));
      sql += ` AND tz."states" @> $${params.length}::jsonb`;
    }

    params.push(limit, offset);
    sql += ` ORDER BY tr."priority" DESC, tr."rate" ASC
             LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const results = await query<DbTaxRate[]>(sql, params);
    return (results || []).map(r => ({ ...r, id: r.taxRateId, rate: Number(r.rate) })) as TaxRate[];
  }

  async findTaxRatesByCategoryAndZone(categoryId: string, zoneId: string, status: TaxRate['isActive'] = true): Promise<TaxRate[]> {
    const results = await query<DbTaxRate[]>(
      `SELECT ${TAX_RATE_COLUMNS} FROM "taxRate" WHERE "taxCategoryId" = $1 
       AND "taxZoneId" = $2 
       AND "isActive" = $3
       ORDER BY "priority" DESC, "rate" ASC`,
      [categoryId, zoneId, status],
    );

    return (results || []).map(r => ({ ...r, id: r.taxRateId, rate: Number(r.rate) })) as TaxRate[];
  }

  // Tax Zone query methods
  async findTaxZoneById(id: string): Promise<TaxZone | null> {
    const result = await queryOne<DbTaxZone>(`SELECT ${TAX_ZONE_COLUMNS} FROM "taxZone" WHERE "taxZoneId" = $1`, [id]);
    if (!result) return null;
    return { ...result, id: result.taxZoneId } as TaxZone;
  }

  async findTaxZoneByCode(code: string): Promise<TaxZone | null> {
    const result = await queryOne<DbTaxZone>(`SELECT ${TAX_ZONE_COLUMNS} FROM "taxZone" WHERE "code" = $1`, [code]);
    if (!result) return null;
    return { ...result, id: result.taxZoneId } as TaxZone;
  }

  async findAllTaxZones(status: TaxZone['isActive'] = true, limit: number = 50, offset: number = 0): Promise<TaxZone[]> {
    const results = await query<DbTaxZone[]>(
      `SELECT ${TAX_ZONE_COLUMNS} FROM "taxZone" WHERE "isActive" = $1
       ORDER BY "isDefault" DESC, "name" ASC
       LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );

    return (results || []).map(r => ({ ...r, id: r.taxZoneId })) as TaxZone[];
  }

  async findTaxZoneForAddress(country: string, state?: string, postalCode?: string, city?: string): Promise<TaxZone | null> {
    const zones = await this.findTaxZonesForAddress(country, state, postalCode, city);
    return zones[0] ?? null;
  }

  /**
   * All zones matching an address, most specific first:
   * state-scoped matches beat country-wide ones, fewer covered countries rank
   * higher (a single-country zone like FR outranks a broad EU zone), then the
   * default flag. Callers should walk the list until a zone yields a rate —
   * the first match may have none configured.
   */
  async findTaxZonesForAddress(country: string, state?: string, postalCode?: string, city?: string): Promise<TaxZone[]> {
    let sql = `
      SELECT ${TAX_ZONE_COLUMNS} FROM "taxZone" WHERE "isActive" = true
      AND "countries" @> $1::jsonb
    `;

    const params: unknown[] = [JSON.stringify([country])];

    if (state) {
      sql += ` AND ("states" IS NULL OR "states" @> $${params.length + 1}::jsonb OR jsonb_array_length("states") = 0)`;
      params.push(JSON.stringify([state]));
    }

    if (postalCode) {
      sql += ` AND ("postcodes" IS NULL OR "postcodes" @> $${params.length + 1}::jsonb OR jsonb_array_length("postcodes") = 0)`;
      params.push(JSON.stringify([postalCode]));
    }

    if (city) {
      sql += ` AND ("cities" IS NULL OR "cities" @> $${params.length + 1}::jsonb OR jsonb_array_length("cities") = 0)`;
      params.push(JSON.stringify([city]));
    }

    if (state) {
      sql += ` ORDER BY ("states" IS NOT NULL AND "states" @> $2::jsonb) DESC,`;
    } else {
      sql += ` ORDER BY`;
    }
    sql += ` jsonb_array_length("countries") ASC, "isDefault" DESC`;

    const results = await query<DbTaxZone[]>(sql, params);
    return (results || []).map(result => ({ ...result, id: result.taxZoneId }) as TaxZone);
  }

  // Tax Category query methods
  async findTaxCategoryById(id: string): Promise<TaxCategory | null> {
    const result = await queryOne<DbTaxCategory>(`SELECT ${TAX_CATEGORY_COLUMNS} FROM "taxCategory" WHERE "taxCategoryId" = $1`, [id]);
    if (!result) return null;
    return { ...result, id: result.taxCategoryId } as TaxCategory;
  }

  async findTaxCategoryByCode(code: string): Promise<TaxCategory | null> {
    const result = await queryOne<DbTaxCategory>(`SELECT ${TAX_CATEGORY_COLUMNS} FROM "taxCategory" WHERE "code" = $1`, [code]);
    if (!result) return null;
    return { ...result, id: result.taxCategoryId } as TaxCategory;
  }

  async findAllTaxCategories(status: TaxCategory['isActive'] = true, limit: number = 50, offset: number = 0): Promise<TaxCategory[]> {
    const results = await query<DbTaxCategory[]>(
      `SELECT ${TAX_CATEGORY_COLUMNS} FROM "taxCategory" WHERE "isActive" = $1
       ORDER BY "sortOrder" ASC, "name" ASC
       LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );

    return (results || []).map(r => ({ ...r, id: r.taxCategoryId })) as TaxCategory[];
  }

  async findDefaultTaxCategory(): Promise<TaxCategory | null> {
    const result = await queryOne<DbTaxCategory>(
      `SELECT ${TAX_CATEGORY_COLUMNS} FROM "taxCategory" WHERE "isDefault" = true AND "isActive" = true
       LIMIT 1`,
    );
    if (!result) return null;
    return { ...result, id: result.taxCategoryId } as TaxCategory;
  }

  // Customer Tax Exemption query methods
  async findCustomerTaxExemptions(customerId: string, status: TaxExemptionStatus = 'approved'): Promise<CustomerTaxExemption[]> {
    try {
      const results = await query<DbCustomerTaxExemption[]>(
        `SELECT ${CUSTOMER_TAX_EXEMPTION_COLUMNS} FROM "customerTaxExemption" WHERE "customerId" = $1 
         AND "status" = $2
         AND ("expiryDate" IS NULL OR "expiryDate" > CURRENT_TIMESTAMP)
         ORDER BY "startDate" DESC`,
        [customerId, status],
      );

      return (results || []).map(r => {
        const parsed = { ...r, id: r.customerTaxExemptionId, exemptionPercent: Number(r.exemptionPercent) } as CustomerTaxExemption;
        // Parse jsonb applicableTaxCategoryIds if present (comes as string from pg)
        if (typeof r.applicableTaxCategoryIds === 'string') {
          try {
            parsed.applicableTaxCategoryIds = JSON.parse(r.applicableTaxCategoryIds as string);
          } catch {
            parsed.applicableTaxCategoryIds = null;
          }
        }
        return parsed;
      });
    } catch {
      return [];
    }
  }

  /**
   * Alias for findCustomerTaxExemptions to maintain backward compatibility
   */
  async findTaxExemptionsByCustomerId(customerId: string, status: TaxExemptionStatus = 'active'): Promise<unknown[]> {
    return this.findCustomerTaxExemptions(customerId, status);
  }

  async findCustomerExemptionsByCategory(
    customerId: string,
    taxCategoryId: string,
    status: TaxExemptionStatus = 'active',
  ): Promise<CustomerTaxExemption[]> {
    const results = await query<DbCustomerTaxExemption[]>(
      `SELECT ${CUSTOMER_TAX_EXEMPTION_COLUMNS} FROM "customerTaxExemption" WHERE "customerId" = $1
       AND ("applicableTaxCategoryIds" IS NULL OR "applicableTaxCategoryIds" ? $2)
       AND "status" = $3
       AND ("expiryDate" IS NULL OR "expiryDate" > CURRENT_TIMESTAMP)
       ORDER BY "startDate" DESC`,
      [customerId, taxCategoryId, status],
    );

    return (results || []).map(r => ({
      ...r,
      id: r.customerTaxExemptionId,
      exemptionPercent: Number(r.exemptionPercent),
    })) as CustomerTaxExemption[];
  }

  /**
   * Find all tax exemptions (for admin management).
   * Epic F — admin exemption management screen.
   */
  async findAllTaxExemptions(status?: TaxExemptionStatus, limit = 50, offset = 0): Promise<CustomerTaxExemption[]> {
    let sql = `SELECT ${CUSTOMER_TAX_EXEMPTION_COLUMNS} FROM "customerTaxExemption"`;
    const params: unknown[] = [];
    if (status) {
      sql += ` WHERE "status" = $1`;
      params.push(status);
    }
    sql += ` ORDER BY "createdAt" DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);
    const results = await query<DbCustomerTaxExemption[]>(sql, params);
    return (results || []).map(r => ({
      ...r,
      id: r.customerTaxExemptionId,
      exemptionPercent: Number(r.exemptionPercent),
    })) as CustomerTaxExemption[];
  }

  /**
   * Get tax rate for a specific address and optional tax category.
   * If `taxCategoryId` is provided, looks up rates for that specific category.
   * Falls back to the default category if no category-specific rate is found.
   */
  async getTaxRateForAddressAndCategory(address: AddressInput, taxCategoryId?: string): Promise<number> {
    const rateInfo = await this.resolveRateForAddress(address, taxCategoryId);
    return rateInfo?.rate ?? 0;
  }

  async getTaxRateInfoForAddress(address: AddressInput, taxCategoryId?: string): Promise<{ rate: number; includeInPrice: boolean } | null> {
    return this.resolveRateForAddress(address, taxCategoryId);
  }

  private async resolveRateForAddress(
    address: AddressInput,
    taxCategoryId?: string,
  ): Promise<{ rate: number; includeInPrice: boolean } | null> {
    // Candidate zones for this address, most specific first. A broad zone
    // (e.g. EU-wide) with no configured rates must not mask a narrower zone
    // that has them — walk the candidates until one yields a rate.
    const taxZones = await this.findTaxZonesForAddress(address.country, address.region, address.postalCode, address.city);
    if (taxZones.length === 0) return null;

    const defaultCategory = await this.findDefaultTaxCategory();

    for (const taxZone of taxZones) {
      // If a specific tax category is provided, try to find rates for it
      if (taxCategoryId) {
        const categoryRates = await this.findTaxRatesByCategoryAndZone(taxCategoryId, taxZone.id, true);
        if (categoryRates && categoryRates.length > 0) {
          const applied = categoryRates[0]; // highest priority (sorted DESC)
          return { rate: applied.rate, includeInPrice: applied.includeInPrice === true };
        }
        // Fall through to default category if no category-specific rate found
      }

      // Use the default tax category
      if (!defaultCategory) return null;

      const taxRates = await this.findTaxRatesByCategoryAndZone(defaultCategory.id, taxZone.id, true);
      if (!taxRates || taxRates.length === 0) continue;

      const applied = taxRates[0];
      return { rate: applied.rate, includeInPrice: applied.includeInPrice === true };
    }

    return null;
  }

  /**
   * Get tax rate for a specific address
   * This method determines the applicable tax rate based on location data
   */
  async getTaxRateForAddress(address: AddressInput): Promise<number> {
    const rateInfo = await this.resolveRateForAddress(address);
    return rateInfo?.rate ?? 0;
  }

  /**
   * Calculate tax for an order based on customer, location and items
   */
  /**
   * Calculate tax for a single line item with a given product ID
   * Simplified version for backward compatibility
   */
  async calculateTaxForLineItem(
    productId: string,
    quantity: number,
    priceCents: number,
    address: {
      country: string;
      region?: string;
      postalCode?: string;
    },
    _customerId?: string,
  ): Promise<{
    taxAmountCents: number;
    rate: number;
    taxableAmountCents: number;
    totalCents: number;
  }> {
    // Find the appropriate tax zone for this address
    const _taxZone = await this.findTaxZoneForAddress(address.country, address.region, address.postalCode);

    // Get the tax rate for this address
    const taxRate = await this.getTaxRateForAddress({
      country: address.country,
      region: address.region,
      postalCode: address.postalCode,
    });

    // Calculate the tax amount
    const taxableAmountCents = quantity * priceCents;
    const taxAmountCents = taxableAmountCents * (taxRate / 100);

    return {
      taxAmountCents,
      rate: taxRate,
      taxableAmountCents,
      totalCents: taxableAmountCents + taxAmountCents,
    };
  }

  async calculateTax(
    items: Array<{
      productId: string;
      taxCategoryId?: string;
      quantity: number;
      unitPriceCents: number;
      taxable?: boolean;
    }>,
    address: AddressInput,
    customerId?: string,
    shippingAmountCents: number = 0,
  ): Promise<TaxCalculationResult> {
    // Implementation would go here - calculating taxes for multiple products
    // with potentially different tax categories and exemptions

    // For simplicity in this implementation, use the getTaxRateForAddress method
    const taxRate = await this.getTaxRateForAddress(address);

    let subtotal = 0;
    const lineItemTaxes: LineItemTax[] = [];

    // Calculate taxes for each line item
    for (const item of items) {
      const itemSubtotal = item.quantity * item.unitPriceCents;
      subtotal += itemSubtotal;

      if (item.taxable === false) {
        lineItemTaxes.push({
          lineItemId: item.productId, // Using productId as lineItem identifier
          productId: item.productId,
          taxAmountCents: 0,
          taxBreakdown: [],
        });
      } else {
        const itemTaxAmount = itemSubtotal * (taxRate / 100);
        const itemTaxBreakdown = [
          {
            rateId: 'default',
            rateName: 'Default Tax Rate',
            rateValue: taxRate,
            taxableAmountCents: itemSubtotal,
            taxAmountCents: itemTaxAmount,
            jurisdictionLevel: 'national',
            jurisdictionName: address.country || 'Unknown',
          },
        ];

        lineItemTaxes.push({
          lineItemId: item.productId, // Using productId as lineItem identifier
          productId: item.productId,
          taxAmountCents: itemTaxAmount,
          taxBreakdown: itemTaxBreakdown,
        });
      }
    }

    // Calculate tax on shipping if applicable
    const shippingTaxAmount = shippingAmountCents * (taxRate / 100);

    // Sum up all taxes
    const totalTaxAmount = lineItemTaxes.reduce((sum, item) => sum + item.taxAmountCents, 0) + shippingTaxAmount;

    return {
      taxAmountCents: totalTaxAmount,
      subtotalCents: subtotal,
      totalCents: subtotal + shippingAmountCents + totalTaxAmount,
      taxBreakdown: [
        {
          rateId: 'default',
          rateName: 'Default Tax Rate',
          rateValue: taxRate,
          taxableAmountCents: subtotal + shippingAmountCents,
          taxAmountCents: totalTaxAmount,
          jurisdictionLevel: 'national',
          jurisdictionName: address.country || 'Unknown',
        },
      ],
      lineItemTaxes,
    };
  }

  /**
   * Calculate complex tax for items with shipping and billing addresses
   * Enhanced version with more detailed parameters
   */
  async calculateComplexTax(params: {
    items: Array<{ product_id: string; tax_category_id?: string; quantity: number; priceCents: number; taxable?: boolean }>;
    shippingAddress: { country: string; region?: string; postal_code?: string; city?: string };
    billingAddress: { country: string; region?: string; postal_code?: string; city?: string };
    subtotalCents: number;
    shippingAmountCents?: number;
    customerId?: string;
    organizationId?: string;
  }): Promise<TaxCalculationResult> {
    const { items: dbItems, shippingAddress: dbShippingAddress, shippingAmountCents = 0, customerId } = params;
    // Convert DB format back to TS format for internal processing
    const items = dbItems.map(item => ({
      productId: item.product_id,
      taxCategoryId: item.tax_category_id,
      quantity: item.quantity,
      unitPriceCents: item.priceCents,
      taxable: item.taxable,
    }));

    const address: AddressInput = {
      country: dbShippingAddress.country,
      region: dbShippingAddress.region,
      postalCode: dbShippingAddress.postal_code,
      city: dbShippingAddress.city,
    };

    // Use the existing calculateTax method for the actual calculation
    return this.calculateTax(items, address, customerId, shippingAmountCents);
  }

  /**
   * Calculate tax for an entire basket by its ID
   * Legacy method for backward compatibility
   */
  async calculateTaxForBasket(
    basketId: string,
    dbAddress: {
      country: string;
      region?: string;
      postal_code?: string;
      city?: string;
    },
    _customerId?: string,
  ): Promise<TaxCalculationResult> {
    // This would typically involve getting the basket from the database first
    // Since we don't have direct access to the basket repository here, we'll implement
    // a simplified version that returns a basic tax calculation

    // Convert DB format address to TS format for internal processing
    const address: AddressInput = {
      country: dbAddress.country,
      region: dbAddress.region,
      postalCode: dbAddress.postal_code,
      city: dbAddress.city,
    };

    // Get the tax rate for this address
    const taxRate = await this.getTaxRateForAddress(address);

    // Since we don't have the actual basket items, return a basic result
    // In a real implementation, you would fetch the basket items and calculate
    // taxes for each item
    return {
      taxAmountCents: 0, // This would be calculated based on basket items
      subtotalCents: 0, // This would be the basket subtotal
      totalCents: 0, // This would be subtotal + tax + shipping
      taxBreakdown: [
        {
          rateId: 'default',
          rateName: 'Default Tax Rate',
          rateValue: taxRate,
          taxableAmountCents: 0, // This would be the taxable amount from the basket
          taxAmountCents: 0, // This would be calculated based on taxable amount and rate
          jurisdictionLevel: 'national',
          jurisdictionName: address.country || 'Unknown',
        },
      ],
      lineItemTaxes: [], // This would contain tax details for each line item
    };
  }

  /**
   * Validate a customer VAT number for a destination country.
   * The VAT prefix must match the destination country and pass the
   * country-specific format check.
   */
  async validateCustomerVatNumber(vatNumber: string, destinationCountry: string): Promise<boolean> {
    const vatCountry = extractCountryFromVat(vatNumber);
    if (!vatCountry || vatCountry !== destinationCountry.toUpperCase()) return false;
    return validateVatNumberFormat(vatNumber, destinationCountry.toUpperCase());
  }

  /**
   * Whether the organization holds any active VAT registration
   * (standard country registration or OSS/IOSS).
   */
  async hasActiveVatRegistration(organizationId: string): Promise<boolean> {
    const registrations = await getVatRegistrationsByMerchant(organizationId);
    const now = Date.now();
    return registrations.some(
      r => r.isActive && !r.deregistrationDate && (!r.effectiveUntil || new Date(r.effectiveUntil).getTime() > now),
    );
  }

  /**
   * Nexus coverage check for a destination.
   * Returns null when the organization has no nexus records configured at
   * all (permissive fallback — zones alone drive the rates), false when
   * nexus records exist but none covers the destination, true when covered.
   */
  async hasNexusCoverage(organizationId: string, address: AddressInput): Promise<boolean | null> {
    const nexusRecords = await taxNexusRepo.findByMerchant(organizationId, true);
    if (!nexusRecords || nexusRecords.length === 0) return null;
    const country = address.country?.toUpperCase();
    const region = (address.region || '').toUpperCase();
    return nexusRecords.some(nexus => {
      if (nexus.country?.toUpperCase() !== country) return false;
      if (!nexus.regionCode) return true; // country-wide nexus
      return nexus.regionCode.toUpperCase() === region;
    });
  }
}

export default new TaxQueryRepo();
