import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Cuisine } from '../../../models/cuisine.model';
import { DifficultyLevel } from '../../../models/recipe.model';
import { AiRecipeService, GeneratedRecipe } from '../../../services/ai-recipe.service';
import { CuisineService } from '../../../services/cuisine.service';
import { AdminNavComponent } from '../admin-nav.component';

@Component({
  imports: [FormsModule, AdminNavComponent],
  templateUrl: './recipe-generation.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`.generation-form,.preview{display:grid;gap:1rem;margin-top:1.5rem;padding:1.5rem;border:1px solid var(--color-border);border-radius:var(--radius-lg)}label{display:grid;gap:.35rem}.actions{display:flex;gap:1rem;align-items:center}.error{color:#9d2f2f}`]
})
export class RecipeGenerationComponent implements OnInit {
  cuisines: Cuisine[] = [];
  cuisineId = '';
  topic = '';
  preferences = '';
  loadingCuisines = false;
  generating = false;
  error = '';
  result?: GeneratedRecipe;

  constructor(private cuisinesService: CuisineService, private ai: AiRecipeService) {}

  ngOnInit(): void {
    this.loadingCuisines = true;
    this.cuisinesService.getAll().subscribe({
      next: cuisines => { this.cuisines = cuisines; this.loadingCuisines = false; },
      error: () => { this.error = 'Unable to load cuisines.'; this.loadingCuisines = false; }
    });
  }

  generate(): void {
    if (!this.cuisineId || this.generating || this.topic.length > 200 || this.preferences.length > 1000) return;
    this.generating = true;
    this.error = '';
    this.result = undefined;
    this.ai.generate({ cuisineId: this.cuisineId, topic: this.topic.trim() || undefined, preferences: this.preferences.trim() || undefined }).subscribe({
      next: result => { this.result = result; this.generating = false; },
      error: error => { this.error = error.error?.message || 'Unable to generate a recipe. Please try again.'; this.generating = false; }
    });
  }

  difficulty(value: DifficultyLevel): string { return DifficultyLevel[value] || 'Unknown'; }
}
