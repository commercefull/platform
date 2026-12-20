/**
 * Support Model — database record types.
 *
 * Record types matching the generated libs/db/types schema — declared
 * in domain so application/interface layers never import db row types.
 */

export type SupportAttachmentRecord = {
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

export type SupportFaqArticleRecord = {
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
