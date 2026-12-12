import type { B2BCompany as DbB2bCompany } from '../../../../libs/db/types';
import { query, queryOne } from '../../../../libs/db';
import { Company, CompanyProps } from '../../domain/entities/Company';
import type { CompanyRepository } from '../../domain/repositories/B2BRepository';

import { B2B_COMPANY_COLUMNS } from 'libs/db/columns';
function rowToProps(row: DbB2bCompany): CompanyProps {
  return {
    ...row,
    legalName: row.legalName ?? undefined,
    taxId: row.taxId ?? undefined,
    status: row.status as CompanyProps['status'],
    paymentTerms: row.paymentTerms as CompanyProps['paymentTerms'],
    creditLimitCents: row.creditLimitCents ?? undefined,
    billingAddress: (row.billingAddress as CompanyProps['billingAddress']) ?? undefined,
    shippingAddress: (row.shippingAddress as CompanyProps['shippingAddress']) ?? undefined,
    contactEmail: row.contactEmail ?? undefined,
    contactPhone: row.contactPhone ?? undefined,
    website: row.website ?? undefined,
    parentId: row.parentId ?? undefined,
  };
}

export class CompanyRepositoryImpl implements CompanyRepository {
  async findById(companyId: string): Promise<Company | null> {
    const row = await queryOne<DbB2bCompany>(`SELECT ${B2B_COMPANY_COLUMNS} FROM "b2bCompany" WHERE "companyId" = $1`, [companyId]);
    return row ? Company.reconstitute(rowToProps(row)) : null;
  }

  async findByOrganizationId(organizationId: string): Promise<Company[]> {
    const rows = await query<DbB2bCompany[]>(
      `SELECT ${B2B_COMPANY_COLUMNS} FROM "b2bCompany" WHERE "organizationId" = $1 ORDER BY "createdAt" DESC`,
      [organizationId],
    );
    return (rows ?? []).map(r => Company.reconstitute(rowToProps(r)));
  }

  async findByName(name: string, organizationId: string): Promise<Company | null> {
    const row = await queryOne<DbB2bCompany>(
      `SELECT ${B2B_COMPANY_COLUMNS} FROM "b2bCompany" WHERE "name" = $1 AND "organizationId" = $2`,
      [name, organizationId],
    );
    return row ? Company.reconstitute(rowToProps(row)) : null;
  }

  async findByParentId(parentId: string): Promise<Company[]> {
    const rows = await query<DbB2bCompany[]>(
      `SELECT ${B2B_COMPANY_COLUMNS} FROM "b2bCompany" WHERE "parentId" = $1 ORDER BY "createdAt" DESC`,
      [parentId],
    );
    return (rows ?? []).map(r => Company.reconstitute(rowToProps(r)));
  }

  async save(company: Company): Promise<void> {
    const json = company.toJSON();
    await query(
      `INSERT INTO "b2bCompany" (
        "companyId", "organizationId", "name", "legalName", "taxId",
        "status", "paymentTerms", "creditLimitCents", "outstandingBalanceCents",
        "billingAddress", "shippingAddress", "contactEmail", "contactPhone",
        "website", "parentId", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      ON CONFLICT ("companyId") DO UPDATE SET
        "name" = EXCLUDED."name",
        "legalName" = EXCLUDED."legalName",
        "taxId" = EXCLUDED."taxId",
        "status" = EXCLUDED."status",
        "paymentTerms" = EXCLUDED."paymentTerms",
        "creditLimitCents" = EXCLUDED."creditLimitCents",
        "outstandingBalanceCents" = EXCLUDED."outstandingBalanceCents",
        "billingAddress" = EXCLUDED."billingAddress",
        "shippingAddress" = EXCLUDED."shippingAddress",
        "contactEmail" = EXCLUDED."contactEmail",
        "contactPhone" = EXCLUDED."contactPhone",
        "website" = EXCLUDED."website",
        "parentId" = EXCLUDED."parentId",
        "updatedAt" = EXCLUDED."updatedAt"
      `,
      [
        json.companyId,
        json.organizationId,
        json.name,
        json.legalName ?? null,
        json.taxId ?? null,
        json.status,
        json.paymentTerms,
        json.creditLimitCents ?? null,
        json.outstandingBalanceCents,
        JSON.stringify(json.billingAddress ?? null),
        JSON.stringify(json.shippingAddress ?? null),
        json.contactEmail ?? null,
        json.contactPhone ?? null,
        json.website ?? null,
        json.parentId ?? null,
        json.createdAt,
        json.updatedAt,
      ],
    );
  }

  async delete(companyId: string): Promise<void> {
    await query(`DELETE FROM "b2bCompany" WHERE "companyId" = $1`, [companyId]);
  }
}
