import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '../../../models/category.model';
import { Region } from '../../../models/region.model';
import { CategoryService } from '../../../services/category.service';
import { RecipeService } from '../../../services/recipe.service';
import { FormsModule } from '@angular/forms';
import { Cuisine } from '../../../models/cuisine.model';
import { DifficultyLevel } from '../../../models/recipe.model';
import { AiRecipeService, GeneratedRecipe } from '../../../services/ai-recipe.service';
import { CuisineService } from '../../../services/cuisine.service';
import { AdminNavComponent } from '../admin-nav.component';
import { AuthService } from '../../../services/auth.service';

@Component({
  imports: [FormsModule, RouterLink, AdminNavComponent],
  templateUrl: './recipe-generation.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './recipe-generation.component.css'
})
export class RecipeGenerationComponent implements OnInit {
  cuisines: Cuisine[] = [];
  categories: Category[] = [];
  regions: Region[] = [];
  categoryId = '';
  regionId: string | null = null;
  saving = false;
  savedId = '';
  cuisineId = '';
  topic = '';
  preferences = '';
  loadingCuisines = false;
  generating = false;
  error = '';
  result?: GeneratedRecipe;

  constructor(private cuisinesService: CuisineService, private ai: AiRecipeService, private categoriesService: CategoryService, private recipes: RecipeService, public auth: AuthService) {}

  ngOnInit(): void {
    this.categoriesService.getAll().subscribe({ next: categories => this.categories = categories, error: () => this.error = 'Unable to load categories.' });
    this.loadingCuisines = true;
    this.cuisinesService.getAll().subscribe({
      next: cuisines => {
        this.cuisines = cuisines;
        if (this.auth.isOperator?.()) {
          const assigned = this.auth.getAssignedCuisineId();
          if (assigned && cuisines.some(c => c.id === assigned)) this.cuisineId = assigned;
          else this.error = 'No active cuisine is assigned to your account.';
        }
        this.loadingCuisines = false;
      },
      error: () => { this.error = 'Unable to load cuisines.'; this.loadingCuisines = false; }
    });
  }

  generate(): void {
    if (!this.cuisineId || this.generating || this.topic.length > 200 || this.preferences.length > 1000) return;
    this.generating = true;
    this.error = '';
    this.result = undefined;
    this.ai.generate({ cuisineId: this.cuisineId, topic: this.topic.trim() || undefined, preferences: this.preferences.trim() || undefined }).subscribe({
      next: result => { this.result = { ...result, videoUrl: null }; this.savedId = ''; this.regionId = null; this.cuisinesService.getRegions(result.cuisineId).subscribe({ next: regions => this.regions = regions, error: () => this.error = 'Unable to load regions.' }); this.generating = false; },
      error: error => { this.error = error.error?.message || 'Unable to generate a recipe. Please try again.'; this.generating = false; }
    });
  }

  removeStep(index: number): void {
    if (!this.result) return;
    this.result.steps.splice(index, 1);
    this.result.steps.forEach((step, i) => step.stepNumber = i + 1);
  }

  saveDraft(): void {
    if (!this.result || !this.categoryId || this.saving) return;
    this.saving = true; this.error = '';
    this.recipes.saveDraft({ ...this.result, categoryId: this.categoryId, regionId: this.regionId || null }).subscribe({
      next: recipe => { this.savedId = recipe.id; this.saving = false; },
      error: error => { const errors = error.error?.errors; this.error = errors ? Object.values(errors).flat().join(' ') : (error.error?.message || 'Unable to save draft.'); this.saving = false; }
    });
  }
  difficulty(value: DifficultyLevel): string { return DifficultyLevel[value] || 'Unknown'; }
}
