import { Recipe } from '../../models/recipe.model';

export async function shareRecipe(recipe: Recipe): Promise<'shared' | 'copied'> {
  const url = new URL(`/recipes/${encodeURIComponent(recipe.id)}`, window.location.origin).href;
  if (navigator.share) {
    try {
      await navigator.share({ title: recipe.title, text: recipe.description, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
