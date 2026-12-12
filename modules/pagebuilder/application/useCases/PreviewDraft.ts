import { PageDraft, PlacedBlockProps } from '../../domain/entities/PageDraft';
import { PageDraftRepository } from '../../domain/repositories/PageDraftRepository';
import { blockSchemaRegistry } from '../../domain/services/BlockSchemaRegistry';
import type { ThemeRegistry } from '../../../theme/domain/services/ThemeRegistry';
import type { ThemeRepository } from '../../../theme/domain/repositories/ThemeRepository';

import { PageDraftNotFoundError } from '../../domain/errors/PageBuilderErrors';

export interface PreviewData {
  draft: PageDraft;
  theme: {
    themeId: string;
    slug: string;
    name: string;
    cssVariables: Record<string, string>;
    customCss?: string;
    headTags: string[];
    bodyAttributes: Record<string, string>;
  };
  blocks: PlacedBlockProps[];
  blockTypes: Map<string, { name: string; icon: string; category: string }>;
}

export class PreviewDraftUseCase {
  constructor(
    private readonly repo: PageDraftRepository,
    private readonly themeRepo: ThemeRepository,
    private readonly themeRegistry: ThemeRegistry,
  ) {}

  async preview(draftId: string): Promise<PreviewData> {
    const draft = await this.repo.findById(draftId);
    if (!draft) throw new PageDraftNotFoundError(draftId);

    const resolved = draft.storeId ? await this.themeRegistry.resolveThemeForStore(draft.storeId, this.themeRepo) : null;

    return {
      draft,
      theme: buildThemeData(draft, resolved, this.themeRegistry),
      blocks: draft.blocks,
      blockTypes: collectBlockTypes(draft),
    };
  }
}

type ResolvedTheme = Awaited<ReturnType<ThemeRegistry['resolveThemeForStore']>>;

function collectBlockTypes(draft: PageDraft): Map<string, { name: string; icon: string; category: string }> {
  const blockTypes = new Map<string, { name: string; icon: string; category: string }>();
  for (const block of draft.blocks) {
    if (!blockTypes.has(block.typeId)) {
      const def = blockSchemaRegistry.get(block.typeId);
      if (def) {
        blockTypes.set(block.typeId, { name: def.name, icon: def.icon, category: def.category });
      }
    }
  }
  return blockTypes;
}

function buildThemeData(draft: PageDraft, resolved: ResolvedTheme, registry: ThemeRegistry): PreviewData['theme'] {
  return {
    themeId: resolved?.theme.themeId || draft.themeId || '',
    slug: resolved?.theme.slug || '',
    name: resolved?.theme.name || 'Unknown',
    cssVariables: resolved?.cssVariables || {},
    customCss: resolved?.customCss,
    headTags: resolved ? registry.generateHeadTags(resolved) : [],
    bodyAttributes: resolved ? registry.generateBodyAttributes(resolved) : {},
  };
}
