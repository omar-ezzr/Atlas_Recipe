import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { API_BASE_URL } from '../../../app-api.config';
import { resolveAssetUrl } from '../../../core/utils/asset-url.util';
import { shareRecipe } from '../../../core/utils/share-recipe.util';
import { DifficultyLevel, Recipe } from '../../../models/recipe.model';
import { FeedCommentsComponent } from '../feed-comments/feed-comments.component';

@Component({
  selector: 'app-feed-post',
  imports: [RouterLink, FeedCommentsComponent],
  templateUrl: './feed-post.component.html',
  styleUrl: './feed-post.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class FeedPostComponent {
  @Input({ required: true }) recipe!: Recipe;
  @Input() isLikeBusy = false;
  @Input() isFavoriteBusy = false;
  @Output() likeToggled = new EventEmitter<Recipe>();
  @Output() favoriteToggled = new EventEmitter<Recipe>();
  avatarFailed = false;
  commentsOpen = false;
  commentsInitialized = false;

  constructor(private toastr: ToastrService) {}

  toggleComments(): void {
    this.commentsOpen = !this.commentsOpen;
    if (this.commentsOpen) this.commentsInitialized = true;
  }

  onCommentCreated(): void { this.recipe.commentCount = (this.recipe.commentCount ?? 0) + 1; }

  imageUrl(path: string | null | undefined): string { return resolveAssetUrl(path, API_BASE_URL); }
  imageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith('/assets/recipe-placeholder.webp')) image.src = '/assets/recipe-placeholder.webp';
  }
  difficulty(): string {
    return this.recipe.difficulty === DifficultyLevel.Easy ? 'Easy' : this.recipe.difficulty === DifficultyLevel.Medium ? 'Medium' : this.recipe.difficulty === DifficultyLevel.Hard ? 'Hard' : '';
  }
  async share(): Promise<void> {
    try {
      if (await shareRecipe(this.recipe) === 'copied') this.toastr.success('Recipe link copied');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.toastr.error('Could not share or copy the recipe link');
    }
  }
}
