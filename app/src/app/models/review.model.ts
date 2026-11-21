import { RecipeAuthor } from './recipe.model';

export interface Review {
  id: string;
  recipeId: string;
  userId: string;
  author: RecipeAuthor;
  rating: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateReview {
  recipeId: string;
  rating: number;
}

export interface UpdateReview {
  rating: number;
}
