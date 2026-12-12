/**
 * FAQ Repository
 * Handles CRUD operations for FAQ categories and articles
 */

import { query, queryOne } from '../../../../libs/db';
import type { SupportFaqArticle as DbSupportFaqArticle, SupportFaqCategory as DbSupportFaqCategory } from '../../../../libs/db/types';

import { SUPPORT_FAQ_ARTICLE_COLUMNS, SUPPORT_FAQ_CATEGORY_COLUMNS } from 'libs/db/columns';
// ============================================================================
// Table Constants
// ============================================================================

/* const _TABLE = {
  FAQ_CATEGORY: Table.SupportFaqCategory,
  FAQ_ARTICLE: Table.SupportFaqArticle,
}; */

// ============================================================================
// Types
// ============================================================================

export type FaqCategory = DbSupportFaqCategory;

export type FaqArticle = DbSupportFaqArticle;

// ============================================================================
// FAQ Categories
// ============================================================================

export async function getCategory(faqCategoryId: string): Promise<FaqCategory | null> {
  const row = await queryOne<DbSupportFaqCategory>(
    'SELECT "faqCategoryId", "parentCategoryId", "name", "slug", "description", "icon", "color", "imageUrl", "sortOrder", "articleCount", "isActive", "isFeatured", "metadata", "createdAt", "updatedAt" FROM "supportFaqCategory" WHERE "faqCategoryId" = $1',
    [faqCategoryId],
  );
  return row ? mapToCategory(row) : null;
}

// ============================================================================
// FAQ Articles
// ============================================================================

export async function getArticle(faqArticleId: string): Promise<FaqArticle | null> {
  const row = await queryOne<DbSupportFaqArticle>(
    'SELECT "faqArticleId", "faqCategoryId", "title", "slug", "content", "contentHtml", "excerpt", "keywords", "relatedArticleIds", "views", "uniqueViews", "helpfulYes", "helpfulNo", "helpfulScore", "sortOrder", "isPublished", "isFeatured", "isPinned", "publishedAt", "authorId", "authorName", "lastEditedBy", "metadata", "createdAt", "updatedAt" FROM "supportFaqArticle" WHERE "faqArticleId" = $1',
    [faqArticleId],
  );
  return row ? mapToArticle(row) : null;
}

async function updateCategoryArticleCount(faqCategoryId: string): Promise<void> {
  await query(
    `UPDATE "supportFaqCategory" SET 
      "articleCount" = (
        SELECT COUNT(*) FROM "supportFaqArticle" 
        WHERE "faqCategoryId" = $1 AND "isPublished" = true
      ),
      "updatedAt" = $2
     WHERE "faqCategoryId" = $1`,
    [faqCategoryId, new Date().toISOString()],
  );
}

// ============================================================================
// Helpers
// ============================================================================

function mapToCategory(row: Record<string, unknown>): FaqCategory {
  return {
    faqCategoryId: row.faqCategoryId as string,
    parentCategoryId: row.parentCategoryId as string | null,
    name: row.name as string,
    slug: row.slug as string | null,
    description: row.description as string | null,
    icon: row.icon as string | null,
    color: row.color as string | null,
    imageUrl: row.imageUrl as string | null,
    sortOrder: parseInt(row.sortOrder as string) || 0,
    articleCount: parseInt(row.articleCount as string) || 0,
    isActive: Boolean(row.isActive),
    isFeatured: Boolean(row.isFeatured),
    metadata: row.metadata as Record<string, unknown> | null,
    createdAt: new Date(row.createdAt as string),
    updatedAt: new Date(row.updatedAt as string),
  };
}

function mapToArticle(row: Record<string, unknown>): FaqArticle {
  return {
    faqArticleId: row.faqArticleId as string,
    faqCategoryId: row.faqCategoryId as string | null,
    title: row.title as string,
    slug: row.slug as string | null,
    content: row.content as string,
    contentHtml: row.contentHtml as string | null,
    excerpt: row.excerpt as string | null,
    keywords: row.keywords as string[] | null,
    relatedArticleIds: row.relatedArticleIds as string[] | null,
    views: parseInt(row.views as string) || 0,
    uniqueViews: parseInt(row.uniqueViews as string) || 0,
    helpfulYes: parseInt(row.helpfulYes as string) || 0,
    helpfulNo: parseInt(row.helpfulNo as string) || 0,
    helpfulScore: row.helpfulScore as string | null,
    sortOrder: parseInt(row.sortOrder as string) || 0,
    isPublished: Boolean(row.isPublished),
    isFeatured: Boolean(row.isFeatured),
    isPinned: Boolean(row.isPinned),
    publishedAt: row.publishedAt ? new Date(row.publishedAt as string) : null,
    authorId: row.authorId as string | null,
    authorName: row.authorName as string | null,
    lastEditedBy: row.lastEditedBy as string | null,
    metadata: row.metadata as Record<string, unknown> | null,
    createdAt: new Date(row.createdAt as string),
    updatedAt: new Date(row.updatedAt as string),
  };
}
export async function getCategoryBySlug(slug: string): Promise<FaqCategory | null> {
  const row = await queryOne<DbSupportFaqCategory>(
    'SELECT "faqCategoryId", "parentCategoryId", "name", "slug", "description", "icon", "color", "imageUrl", "sortOrder", "articleCount", "isActive", "isFeatured", "metadata", "createdAt", "updatedAt" FROM "supportFaqCategory" WHERE "slug" = $1',
    [slug],
  );
  return row ? mapToCategory(row) : null;
}

export async function getCategories(activeOnly: boolean = true): Promise<FaqCategory[]> {
  let whereClause = '1=1';
  if (activeOnly) {
    whereClause = '"isActive" = true';
  }

  const rows = await query<DbSupportFaqCategory[]>(
    `SELECT ${SUPPORT_FAQ_CATEGORY_COLUMNS} FROM "supportFaqCategory" WHERE ${whereClause} ORDER BY "sortOrder" ASC, "name" ASC`,
  );
  return (rows || []).map(mapToCategory);
}

export async function getFeaturedCategories(): Promise<FaqCategory[]> {
  const rows = await query<
    DbSupportFaqCategory[]
  >(`SELECT ${SUPPORT_FAQ_CATEGORY_COLUMNS} FROM "supportFaqCategory" WHERE "isActive" = true AND "isFeatured" = true 
     ORDER BY "sortOrder" ASC`);
  return (rows || []).map(mapToCategory);
}

export async function saveCategory(category: Partial<FaqCategory> & { name: string }): Promise<FaqCategory> {
  const now = new Date().toISOString();
  const slug =
    category.slug ||
    category.name
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');

  if (category.faqCategoryId) {
    await query(
      `UPDATE "supportFaqCategory" SET
        "parentCategoryId" = $1, "name" = $2, "slug" = $3, "description" = $4,
        "icon" = $5, "color" = $6, "imageUrl" = $7, "sortOrder" = $8,
        "isActive" = $9, "isFeatured" = $10, "metadata" = $11, "updatedAt" = $12
      WHERE "faqCategoryId" = $13`,
      [
        category.parentCategoryId,
        category.name,
        slug,
        category.description,
        category.icon,
        category.color,
        category.imageUrl,
        category.sortOrder || 0,
        category.isActive !== false,
        category.isFeatured || false,
        category.metadata ? JSON.stringify(category.metadata) : null,
        now,
        category.faqCategoryId,
      ],
    );
    return (await getCategory(category.faqCategoryId))!;
  } else {
    const result = await queryOne<DbSupportFaqCategory>(
      `INSERT INTO "supportFaqCategory" (
        "parentCategoryId", "name", "slug", "description", "icon", "color",
        "imageUrl", "sortOrder", "isActive", "isFeatured", "metadata",
        "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        category.parentCategoryId,
        category.name,
        slug,
        category.description,
        category.icon,
        category.color,
        category.imageUrl,
        category.sortOrder || 0,
        true,
        category.isFeatured || false,
        category.metadata ? JSON.stringify(category.metadata) : null,
        now,
        now,
      ],
    );
    return mapToCategory(result!);
  }
}

export async function deleteCategory(faqCategoryId: string): Promise<void> {
  // Move articles to uncategorized
  await query('UPDATE "supportFaqArticle" SET "faqCategoryId" = NULL WHERE "faqCategoryId" = $1', [faqCategoryId]);
  await query('DELETE FROM "supportFaqCategory" WHERE "faqCategoryId" = $1', [faqCategoryId]);
}

export async function getArticleBySlug(slug: string): Promise<FaqArticle | null> {
  const row = await queryOne<DbSupportFaqArticle>(
    'SELECT "faqArticleId", "faqCategoryId", "title", "slug", "content", "contentHtml", "excerpt", "keywords", "relatedArticleIds", "views", "uniqueViews", "helpfulYes", "helpfulNo", "helpfulScore", "sortOrder", "isPublished", "isFeatured", "isPinned", "publishedAt", "authorId", "authorName", "lastEditedBy", "metadata", "createdAt", "updatedAt" FROM "supportFaqArticle" WHERE "slug" = $1',
    [slug],
  );
  return row ? mapToArticle(row) : null;
}

export async function getArticles(
  filters?: { faqCategoryId?: string; isPublished?: boolean; isFeatured?: boolean },
  pagination?: { limit?: number; offset?: number },
): Promise<{ data: FaqArticle[]; total: number }> {
  let whereClause = '1=1';
  const params: unknown[] = [];
  let paramIndex = 1;

  if (filters?.faqCategoryId) {
    whereClause += ` AND "faqCategoryId" = $${paramIndex++}`;
    params.push(filters.faqCategoryId);
  }
  if (filters?.isPublished !== undefined) {
    whereClause += ` AND "isPublished" = $${paramIndex++}`;
    params.push(filters.isPublished);
  }
  if (filters?.isFeatured !== undefined) {
    whereClause += ` AND "isFeatured" = $${paramIndex++}`;
    params.push(filters.isFeatured);
  }

  const countResult = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "supportFaqArticle" WHERE ${whereClause}`, params);

  const limit = pagination?.limit || 20;
  const offset = pagination?.offset || 0;

  const rows = await query<DbSupportFaqArticle[]>(
    `SELECT ${SUPPORT_FAQ_ARTICLE_COLUMNS} FROM "supportFaqArticle" WHERE ${whereClause} 
     ORDER BY "isPinned" DESC, "sortOrder" ASC, "views" DESC
     LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
    [...params, limit, offset],
  );

  return {
    data: (rows || []).map(mapToArticle),
    total: parseInt(countResult?.count || '0'),
  };
}

export async function searchArticles(searchQuery: string, limit: number = 10): Promise<FaqArticle[]> {
  const rows = await query<DbSupportFaqArticle[]>(
    `SELECT ${SUPPORT_FAQ_ARTICLE_COLUMNS} FROM "supportFaqArticle" WHERE "isPublished" = true 
     AND ("title" ILIKE $1 OR "content" ILIKE $1 OR $2 = ANY("keywords"))
     ORDER BY "views" DESC
     LIMIT $3`,
    [`%${searchQuery}%`, searchQuery.toLowerCase(), limit],
  );
  return (rows || []).map(mapToArticle);
}

export async function getPopularArticles(limit: number = 10): Promise<FaqArticle[]> {
  const rows = await query<DbSupportFaqArticle[]>(
    `SELECT ${SUPPORT_FAQ_ARTICLE_COLUMNS} FROM "supportFaqArticle" WHERE "isPublished" = true 
     ORDER BY "views" DESC LIMIT $1`,
    [limit],
  );
  return (rows || []).map(mapToArticle);
}

export async function getRelatedArticles(faqArticleId: string, limit: number = 5): Promise<FaqArticle[]> {
  const article = await getArticle(faqArticleId);
  if (!article) return [];

  // Get explicitly related articles first
  if (article.relatedArticleIds?.length) {
    const rows = await query<DbSupportFaqArticle[]>(
      `SELECT ${SUPPORT_FAQ_ARTICLE_COLUMNS} FROM "supportFaqArticle" WHERE "faqArticleId" = ANY($1) AND "isPublished" = true
       LIMIT $2`,
      [article.relatedArticleIds, limit],
    );
    if (rows && rows.length >= limit) {
      return rows.map(mapToArticle);
    }
  }

  // Fall back to same category
  const rows = await query<DbSupportFaqArticle[]>(
    `SELECT ${SUPPORT_FAQ_ARTICLE_COLUMNS} FROM "supportFaqArticle" WHERE "faqCategoryId" = $1 AND "faqArticleId" != $2 AND "isPublished" = true
     ORDER BY "views" DESC LIMIT $3`,
    [article.faqCategoryId, faqArticleId, limit],
  );
  return (rows || []).map(mapToArticle);
}

// `||`/`?`-style defaulting kept out of the save params to keep complexity low.
function fallback<T, D>(value: T | undefined | null, defaultValue: D): T | D {
  return value || defaultValue;
}
function jsonOpt(value: unknown): string | null {
  return value ? JSON.stringify(value) : null;
}

function articleSharedValues(article: Partial<FaqArticle> & { title: string; content: string }, slug: string): unknown[] {
  return [
    article.faqCategoryId,
    article.title,
    slug,
    article.content,
    article.contentHtml,
    article.excerpt,
    article.keywords,
    article.relatedArticleIds,
    fallback(article.sortOrder, 0),
    fallback(article.isPublished, false),
    fallback(article.isFeatured, false),
    fallback(article.isPinned, false),
  ];
}

export async function saveArticle(article: Partial<FaqArticle> & { title: string; content: string }): Promise<FaqArticle> {
  const now = new Date().toISOString();
  const slug =
    article.slug ||
    article.title
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');

  if (article.faqArticleId) {
    await query(
      `UPDATE "supportFaqArticle" SET
        "faqCategoryId" = $1, "title" = $2, "slug" = $3, "content" = $4,
        "contentHtml" = $5, "excerpt" = $6, "keywords" = $7, "relatedArticleIds" = $8,
        "sortOrder" = $9, "isPublished" = $10, "isFeatured" = $11, "isPinned" = $12,
        "publishedAt" = $13, "lastEditedBy" = $14, "metadata" = $15, "updatedAt" = $16
      WHERE "faqArticleId" = $17`,
      [
        ...articleSharedValues(article, slug),
        article.isPublished && !article.publishedAt ? now : article.publishedAt?.toISOString(),
        article.lastEditedBy,
        jsonOpt(article.metadata),
        now,
        article.faqArticleId,
      ],
    );

    // Update category article count
    if (article.faqCategoryId) {
      await updateCategoryArticleCount(article.faqCategoryId);
    }

    return (await getArticle(article.faqArticleId))!;
  } else {
    const result = await queryOne<DbSupportFaqArticle>(
      `INSERT INTO "supportFaqArticle" (
        "faqCategoryId", "title", "slug", "content", "contentHtml", "excerpt",
        "keywords", "relatedArticleIds", "sortOrder", "isPublished", "isFeatured",
        "isPinned", "publishedAt", "authorId", "authorName", "metadata",
        "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *`,
      [
        ...articleSharedValues(article, slug),
        article.isPublished ? now : null,
        article.authorId,
        article.authorName,
        jsonOpt(article.metadata),
        now,
        now,
      ],
    );

    // Update category article count
    if (article.faqCategoryId) {
      await updateCategoryArticleCount(article.faqCategoryId);
    }

    return mapToArticle(result!);
  }
}

export async function publishArticle(faqArticleId: string): Promise<void> {
  const now = new Date().toISOString();
  const article = await getArticle(faqArticleId);

  await query(
    `UPDATE "supportFaqArticle" SET "isPublished" = true, "publishedAt" = $1, "updatedAt" = $1
     WHERE "faqArticleId" = $2`,
    [now, faqArticleId],
  );

  if (article?.faqCategoryId) {
    await updateCategoryArticleCount(article.faqCategoryId);
  }
}

export async function unpublishArticle(faqArticleId: string): Promise<void> {
  const article = await getArticle(faqArticleId);

  await query(
    `UPDATE "supportFaqArticle" SET "isPublished" = false, "updatedAt" = $1
     WHERE "faqArticleId" = $2`,
    [new Date().toISOString(), faqArticleId],
  );

  if (article?.faqCategoryId) {
    await updateCategoryArticleCount(article.faqCategoryId);
  }
}

export async function deleteArticle(faqArticleId: string): Promise<void> {
  const article = await getArticle(faqArticleId);
  await query('DELETE FROM "supportFaqArticle" WHERE "faqArticleId" = $1', [faqArticleId]);

  if (article?.faqCategoryId) {
    await updateCategoryArticleCount(article.faqCategoryId);
  }
}

export async function incrementViews(faqArticleId: string, isUnique: boolean = false): Promise<void> {
  if (isUnique) {
    await query(
      `UPDATE "supportFaqArticle" SET "views" = "views" + 1, "uniqueViews" = "uniqueViews" + 1
       WHERE "faqArticleId" = $1`,
      [faqArticleId],
    );
  } else {
    await query('UPDATE "supportFaqArticle" SET "views" = "views" + 1 WHERE "faqArticleId" = $1', [faqArticleId]);
  }
}

export async function submitHelpfulVote(faqArticleId: string, isHelpful: boolean): Promise<void> {
  if (isHelpful) {
    await query(
      `UPDATE "supportFaqArticle" SET 
        "helpfulYes" = "helpfulYes" + 1,
        "helpfulScore" = ("helpfulYes" + 1)::decimal / NULLIF("helpfulYes" + "helpfulNo" + 1, 0)
       WHERE "faqArticleId" = $1`,
      [faqArticleId],
    );
  } else {
    await query(
      `UPDATE "supportFaqArticle" SET 
        "helpfulNo" = "helpfulNo" + 1,
        "helpfulScore" = "helpfulYes"::decimal / NULLIF("helpfulYes" + "helpfulNo" + 1, 0)
       WHERE "faqArticleId" = $1`,
      [faqArticleId],
    );
  }
}
