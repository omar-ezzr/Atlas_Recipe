import { CommonModule } from '@angular/common';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { API_BASE_URL } from '../../app-api.config';
import { resolveAssetUrl } from '../../core/utils/asset-url.util';
import { FavoriteRecipe, FavoriteService } from '../../services/favorite.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { RecipeCardSkeletonComponent } from '../../shared/components/recipe-card-skeleton/recipe-card-skeleton.component';

@Component({
    selector: 'app-saved-recipes',
    imports: [CommonModule, RouterModule, EmptyStateComponent, RecipeCardSkeletonComponent],
    templateUrl: './saved-recipes.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './saved-recipes.component.css'
})
export class SavedRecipesComponent implements OnInit {
  favorites: FavoriteRecipe[] = [];
  isLoading = true;
  error = false;
  removing = new Set<string>();
  removalErrors = new Set<string>();

  constructor(private favoriteService: FavoriteService) {}

  ngOnInit(): void {
    this.loadFavorites();
  }

  loadFavorites(): void {
    this.isLoading = true;
    this.error = false;
    this.favoriteService.getMine().subscribe({
      next: favorites => { this.favorites = favorites; this.isLoading = false; },
      error: () => { this.error = true; this.isLoading = false; }
    });
  }

  imageUrl(favorite: FavoriteRecipe): string {
    return resolveAssetUrl(favorite.recipeImageUrl, API_BASE_URL);
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.getAttribute('src') !== '/assets/recipe-placeholder.webp') {
      image.src = '/assets/recipe-placeholder.webp';
    }
  }

  removeFavorite(favorite: FavoriteRecipe): void {
    if (this.removing.has(favorite.recipeId)) return;

    this.removing.add(favorite.recipeId);
    this.removalErrors.delete(favorite.recipeId);
    this.favoriteService.remove(favorite.recipeId).subscribe({
      next: () => {
        this.favorites = this.favorites.filter(item => item.recipeId !== favorite.recipeId);
        this.removing.delete(favorite.recipeId);
      },
      error: () => {
        this.removing.delete(favorite.recipeId);
        this.removalErrors.add(favorite.recipeId);
      }
    });
  }

  trackFavorite(_index: number, favorite: FavoriteRecipe): string {
    return favorite.id;
  }
}
