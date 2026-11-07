
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { API_BASE_URL } from '../../../app-api.config';
import { DifficultyLevel, Recipe } from '../../../models/recipe.model';
import { resolveAssetUrl } from '../../../core/utils/asset-url.util';

@Component({
    selector: 'app-recipe-card',
    imports: [RouterLink],
    templateUrl: './recipe-card.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./recipe-card.component.css', './recipe-card-results.css']
})
export class RecipeCardComponent {
  @Input({ required: true }) recipe!: Recipe;
  @Input() isFavorite = false;
  @Input() isLiked = false;
  @Input() showFavorite = true;
  @Input() showLike = true;
  @Input() showDescriptionFallback = true;
  @Input() resultsView = false;
  @Input() isLikeBusy = false;
  @Input() isFavoriteBusy = false;
  @Input() canManage = false;
  @Input() showManageActions = true;

  @Output() favoriteToggled = new EventEmitter<Recipe>();
  @Output() likeToggled = new EventEmitter<Recipe>();
  @Output() edit = new EventEmitter<Recipe>();
  @Output() delete = new EventEmitter<Recipe>();

  difficultyLabel(value: DifficultyLevel): string {
    return value === DifficultyLevel.Easy
      ? 'Easy'
      : value === DifficultyLevel.Medium
        ? 'Medium'
        : 'Hard';
  }

  imageUrl(): string {
    return resolveAssetUrl(this.recipe.imageUrl, API_BASE_URL);
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith("/assets/recipe-placeholder.webp")) image.src = "/assets/recipe-placeholder.webp";
  }

  onLikeClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.likeToggled.emit(this.recipe);
  }

  onFavoriteClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.favoriteToggled.emit(this.recipe);
  }
}
