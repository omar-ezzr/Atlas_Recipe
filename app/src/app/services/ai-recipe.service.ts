import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../app-api.config';
import { DifficultyLevel, RecipeIngredientInput, RecipeStepInput } from '../models/recipe.model';

export interface GenerateRecipeRequest { cuisineId: string; topic?: string; preferences?: string; }
export interface GeneratedRecipe {
  title: string;
  description: string;
  cuisineId: string;
  preparationTimeMinutes: number;
  difficulty: DifficultyLevel;
  ingredients: RecipeIngredientInput[];
  steps: RecipeStepInput[];
  traditionalName?: string | null;
  originDescription?: string | null;
  isTraditional: boolean;
  servingOccasion?: string | null;
  videoUrl?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AiRecipeService {
  constructor(private http: HttpClient) {}
  generate(request: GenerateRecipeRequest): Observable<GeneratedRecipe> {
    return this.http.post<GeneratedRecipe>(`${API_BASE_URL}/admin/ai/recipes/generate`, request);
  }
}
