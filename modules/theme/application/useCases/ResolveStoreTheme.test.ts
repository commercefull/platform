import '../../tests/testUtils';
import { createTheme, lazyMock } from '../../tests/testUtils';
import { themeRegistry } from '../../domain/services/ThemeRegistry';
import type { ThemeRepository } from '../../domain/repositories/ThemeRepository';
import { ResolveStoreThemeUseCase } from './ResolveStoreTheme';

describe('ResolveStoreThemeUseCase', () => {
  let repository: jest.Mocked<ThemeRepository>;
  let useCase: ResolveStoreThemeUseCase;

  beforeEach(() => {
    jest.resetAllMocks();
    repository = lazyMock<ThemeRepository>();
    useCase = new ResolveStoreThemeUseCase(repository);
  });

  describe('execute', () => {
    it('should resolve the assigned theme for a store', async () => {
      const theme = createTheme();
      theme.activate();
      themeRegistry.registerTheme(theme);
      repository.findThemeAssignment.mockResolvedValue({ themeId: theme.themeId });
      repository.findOverrideByStore.mockResolvedValue(null);

      const result = await useCase.execute('store-1');

      expect(repository.findThemeAssignment).toHaveBeenCalledWith('store-1');
      expect(result?.theme.themeId).toBe(theme.themeId);
      expect(result?.settings).toEqual(expect.any(Object));
      expect(result?.cssVariables).toEqual(expect.any(Object));
    });

    it('should return null when the store has no assignment', async () => {
      repository.findThemeAssignment.mockResolvedValue(null);

      expect(await useCase.execute('store-x')).toBeNull();
    });

    it('should return null when the assigned theme is not registered', async () => {
      repository.findThemeAssignment.mockResolvedValue({ themeId: 'unregistered-theme' });

      expect(await useCase.execute('store-1')).toBeNull();
    });
  });

  describe('executeBySlug', () => {
    it('should resolve a theme already in the registry without hitting the repository', async () => {
      const theme = createTheme({ slug: 'registry-slug' });
      theme.activate();
      themeRegistry.registerTheme(theme);

      const result = await useCase.executeBySlug('registry-slug', { accent: 'blue' });

      expect(result?.theme.slug).toBe('registry-slug');
      expect(repository.findBySlug).not.toHaveBeenCalled();
    });

    it('should load an unregistered slug from the repository and register it', async () => {
      const theme = createTheme({ themeId: 'theme-db', slug: 'db-slug' });
      theme.activate();
      repository.findBySlug.mockResolvedValue(theme);

      const result = await useCase.executeBySlug('db-slug');

      expect(repository.findBySlug).toHaveBeenCalledWith('db-slug');
      expect(result?.theme.themeId).toBe('theme-db');
      expect(themeRegistry.getThemeBySlug('db-slug')).toBe(theme);
    });

    it('should return null when the slug resolves to an inactive theme', async () => {
      repository.findBySlug.mockResolvedValue(createTheme({ slug: 'draft-slug' }));

      expect(await useCase.executeBySlug('draft-slug')).toBeNull();
    });

    it('should return null when the slug does not exist', async () => {
      repository.findBySlug.mockResolvedValue(null);

      expect(await useCase.executeBySlug('missing-slug')).toBeNull();
    });
  });
});
