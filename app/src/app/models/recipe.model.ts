export enum DifficultyLevel {
  Easy = 1,
  Medium = 2,
  Hard = 3
}

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export enum RecipeMediaType { Image = 1 }
export interface RecipeMedia { id: string; url: string; mediaType: RecipeMediaType; contentType: string; isMain: boolean; sortOrder: number; }

export interface RecipeAuthor {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface RecipeIngredientInput {
  name: string;
  quantity: string;
}

export interface RecipeStepInput {
  stepNumber: number;
  instruction: string;
}

export interface Recipe {
  id: string;
  status?: number;
  title: string;
  description: string;
  preparationTimeMinutes: number;
  categoryId: string;
  category: string;
  cuisineId: string;
  cuisineName: string;
  cuisineSlug: string;
  regionId?: string | null;
  regionName?: string | null;
  regionSlug?: string | null;
  difficulty: DifficultyLevel;
  author: RecipeAuthor;
  imageUrl?: string;
  videoUrl?: string | null;
  media?: RecipeMedia[];
  traditionalName?: string | null;
  originDescription?: string | null;
  isTraditional: boolean;
  servingOccasion?: string | null;
  ingredients: RecipeIngredientInput[];
  steps: RecipeStepInput[];
  likeCount?: number;
  commentCount?: number;
  isLikedByCurrentUser?: boolean;
  isFavoriteByCurrentUser?: boolean;
  isFollowingCuisine?: boolean;
}

export interface CreateRecipe {
  title: string;
  description: string;
  preparationTimeMinutes: number;
  categoryId: string;
  cuisineId: string;
  regionId?: string | null;
  difficulty: DifficultyLevel;
  imageUrl?: string | null;
  videoUrl?: string | null;
  traditionalName?: string | null;
  originDescription?: string | null;
  isTraditional: boolean;
  servingOccasion?: string | null;
  ingredients: RecipeIngredientInput[];
  steps: RecipeStepInput[];
}
