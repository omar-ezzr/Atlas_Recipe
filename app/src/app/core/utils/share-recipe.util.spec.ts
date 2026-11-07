import { shareRecipe } from './share-recipe.util';
import { Recipe } from '../../models/recipe.model';

describe('shareRecipe', () => {
  const recipe = { id: '123', title: 'Soup', description: 'Warm soup' } as Recipe;
  let originalShare: PropertyDescriptor | undefined;
  let originalClipboard: PropertyDescriptor | undefined;
  beforeEach(() => {
    originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  });
  afterEach(() => {
    if (originalShare) Object.defineProperty(navigator, 'share', originalShare); else delete (navigator as any).share;
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard); else delete (navigator as any).clipboard;
  });
  it('shares an absolute recipe URL', async () => {
    const share = jasmine.createSpy('share').and.resolveTo();
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    expect(await shareRecipe(recipe)).toBe('shared');
    expect(share).toHaveBeenCalledWith(jasmine.objectContaining({ url: `${window.location.origin}/recipes/123` }));
  });
  it('copies the URL when Web Share is unavailable', async () => {
    const writeText = jasmine.createSpy('writeText').and.resolveTo();
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    expect(await shareRecipe(recipe)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/recipes/123`);
  });
  it('reports a failed copy', async () => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('denied')) } });
    await expectAsync(shareRecipe(recipe)).toBeRejected();
  });
});
