import { shareRecipe } from '../core/utils/share-recipe.util';
import { AuthRequiredService } from '../shared/components/auth-required-dialog/auth-required-dialog.component';
import { inject, Component, OnInit, ChangeDetectionStrategy, ElementRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { RecipeService } from '../services/recipe.service';
import { CreateRecipe, DifficultyLevel, Recipe, RecipeMedia, RecipeMediaType } from '../models/recipe.model';
import { Review, ReviewService } from '../services/review.service';
import { API_BASE_URL } from '../app-api.config';
import { resolveAssetUrl } from '../core/utils/asset-url.util';
import { FavoriteService } from '../services/favorite.service';
import { AuthService } from '../services/auth.service';
import { ToastrService } from '@openng/ngx-toastr';
import { CommentService } from '../services/comment.service';
import { RecipeComment } from '../models/recipe-comment.model';
import { LikeService } from '../services/like.service';
import { Category } from '../models/category.model';
import { Cuisine } from '../models/cuisine.model';
import { Region } from '../models/region.model';
import { CategoryService } from '../services/category.service';
import { CuisineService } from '../services/cuisine.service';
import { RecipeFormMapper } from '../core/recipes/recipe-form.mapper';
import { RECIPE_IMAGE_CREDITS, RecipeImageCredit } from './recipe-image-credits';
import { parseVideoUrl } from '../core/utils/video-url.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';

@Component({
    selector: 'app-recipe-details',
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './recipe-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./recipe-details.component.css', './recipe-rating.css', './recipe-actions.css', './recipe-video.css']
})
export class RecipeDetailsComponent implements OnInit {
  videoPlaying = false;
  videoEmbedUrl: SafeResourceUrl | null = null;
  videoInput = '';
  videoBusy = false;
  videoError = '';
  videoSuccess = '';
  private currentRecipeId: string | null = null;
  private destroyRef = inject(DestroyRef);
  get video() { return parseVideoUrl(this.recipe?.videoUrl); }

  playVideo(): void {
    const embed = this.video?.embedUrl;
    if (!embed) return;
    this.videoEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embed);
    this.videoPlaying = true;
  }
  private resetVideo(): void { this.videoPlaying = false; this.videoEmbedUrl = null; }

  canEditVideo(): boolean {
    if (!this.recipe || !this.auth.isLoggedIn()) return false;
    if (this.auth.isAdmin()) return true;
    const assignedCuisineId = this.auth.getAssignedCuisineId();
    return this.auth.isOperator() && !!assignedCuisineId && assignedCuisineId === this.recipe.cuisineId;
  }

  saveVideo(remove = false): void {
    if (!this.recipe || this.videoBusy || !this.canEditVideo()) return;
    const value = remove ? '' : this.videoInput.trim();
    this.videoError = '';
    this.videoSuccess = '';
    if (value && !parseVideoUrl(value)) { this.videoError = 'Enter a safe public HTTPS video URL.'; return; }
    const id = this.recipe.id;
    this.videoBusy = true;
    this.recipeService.updateVideo(id, value || null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        this.videoBusy = false;
        if (this.recipe?.id !== id) return;
        this.recipe = updated;
        this.videoInput = updated.videoUrl ?? '';
        this.resetVideo();
        this.videoSuccess = value ? 'Video saved.' : 'Video removed.';
      },
      error: () => { this.videoBusy = false; if (this.recipe?.id === id) this.videoError = 'Could not save the video. Please try again.'; }
    });
  }
  get activeImageCredit(): RecipeImageCredit | undefined {
    const url = this.activeMedia?.url || this.recipe?.imageUrl;
    const prefix = '/images/recipes/';
    if (!url?.startsWith(prefix)) return undefined;
    return RECIPE_IMAGE_CREDITS[url.slice(prefix.length)];
  }
  private authRequired = inject(AuthRequiredService);
  private element = inject(ElementRef) as ElementRef<HTMLElement>;
  recipe?: Recipe;
  isLoading = true;
  isFavorite = false;
  isLiked = false;
  likeCount = 0;
  isLikeBusy = false;
  isFavoriteBusy = false;
  actionsOpen = false;
  isDeleting = false;
  isEditMode = false;
  isSaving = false;
  editError = '';
  activeMediaId: string | null = null;
  isMediaChanging = false;
  editRecipeModel: CreateRecipe | null = null;
  categories: Category[] = [];
  cuisines: Cuisine[] = [];
  regions: Region[] = [];
  readonly DifficultyLevel = DifficultyLevel;
  readonly ratingStars = [1, 2, 3, 4, 5];
  hoveredRating = 0;

  reviews: Review[] = [];
  comments: RecipeComment[] = [];
  newComment = '';
  editingCommentId: string | null = null;
  editingCommentContent = '';

  newReview = { rating: 5 };
  isReviewBusy = false;
  reviewsLoaded = false;

  reviewError = '';
  reviewSuccess = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private recipeService: RecipeService,
    private categoryService: CategoryService,
    private cuisineService: CuisineService,
    private reviewService: ReviewService,
    private favoriteService: FavoriteService,
    private likeService: LikeService,
    private commentService: CommentService,
    public auth: AuthService,
    private toastr: ToastrService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.loadEditLookups();

    if (this.route.paramMap) {
      this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => this.loadRecipe(params.get('id')));
    } else this.loadRecipe(this.route.snapshot.paramMap.get('id'));
  }

  private loadRecipe(id: string | null): void {
    this.currentRecipeId = id;
    this.resetVideo();
    this.recipe = undefined;
    this.videoInput = '';
    this.videoError = '';
    this.videoSuccess = '';
    this.isLoading = true;

    if (!id) {
      this.isLoading = false;
      return;
    }

    this.recipeService.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        if (this.currentRecipeId !== id) return;
        this.recipe = data;
        this.videoInput = data.videoUrl ?? '';
        this.activeMediaId = this.orderedMedia.find(item => item.isMain)?.id ?? this.orderedMedia[0]?.id ?? null;
        this.isLiked = !!data.isLikedByCurrentUser;
        this.likeCount = Math.max(0, data.likeCount || 0);
        this.isLoading = false;
        this.loadReviews(data.id);
        this.loadComments(data.id);
        this.loadFavorite(data.id);
        this.loadLike(data.id);

        if (this.route.snapshot.queryParamMap.get('edit') === 'true' && this.canManageRecipe()) {
          this.enterEditMode(false);
        }
      },
      error: () => {
        if (this.currentRecipeId !== id) return;
        this.reviewError = 'Failed to load recipe.';
        this.isLoading = false;
      }
    });
  }

  loadLike(recipeId: string): void {
    if (!this.auth.isLoggedIn()) {
      return;
    }

    this.likeService.getStatus(recipeId).subscribe({
      next: result => {
        this.isLiked = result.isLiked;
        this.likeCount = Math.max(0, result.likeCount || 0);
      },
      error: () => {
        this.isLiked = false;
      }
    });
  }

  loadFavorite(recipeId: string): void {
    if (!this.auth.isLoggedIn()) {
      return;
    }

    this.favoriteService.check(recipeId).subscribe({
      next: result => this.isFavorite = result.isFavorite,
      error: () => this.isFavorite = false
    });
  }

  loadReviews(recipeId: string): void {
    this.reviewsLoaded = false;
    this.reviewError = '';
    this.reviewService.getByRecipe(recipeId).subscribe({
      next: reviews => {
        this.reviews = reviews;
        this.reviewsLoaded = true;
        this.isReviewBusy = false;
        const own = this.currentReview;
        if (own) this.newReview.rating = own.rating;
      },
      error: () => {
        this.reviewError = 'Failed to load ratings. Please try again.';
        this.isReviewBusy = false;
      }
    });
  }

  get currentReview(): Review | undefined {
    const userId = this.auth.isLoggedIn() ? this.auth.getCurrentUserId() : null;
    return userId ? this.reviews.find(review => review.userId === userId) : undefined;
  }

  get averageRating(): number {
    return this.reviews.length ? this.reviews.reduce((sum, review) => sum + review.rating, 0) / this.reviews.length : 0;
  }

  loadComments(recipeId: string): void {
    this.commentService.getByRecipe(recipeId).subscribe({
      next: result => this.comments = result.items,
      error: () => this.toastr.error('Failed to load comments')
    });
  }

  async share(): Promise<void> {
    if (!this.recipe) return;
    try {
      if (await shareRecipe(this.recipe) === 'copied') this.toastr.success('Recipe link copied');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.toastr.error('Could not share or copy the recipe link');
    }
  }

  submitReview(): void {
    if (this.isReviewBusy || !this.reviewsLoaded) return;
    if (!this.auth.hasStoredSession()) { this.authRequired.open('rate recipes'); return; }
    if (!this.auth.isLoggedIn()) {
      this.isReviewBusy = true;
      this.auth.restoreSession().subscribe({
        next: restored => { this.isReviewBusy = false; if (restored) this.submitReview(); else this.authRequired.open('rate recipes'); },
        error: () => { this.isReviewBusy = false; this.authRequired.open('rate recipes'); }
      });
      return;
    }
    if (!this.recipe) {
      return;
    }

    this.reviewError = '';
    this.reviewSuccess = '';

    const rating = Number(this.newReview.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      this.reviewError = 'Rating must be between 1 and 5.';
      return;
    }

    this.isReviewBusy = true;
    const existing = this.currentReview;
    const request = existing ? this.reviewService.update(existing.id, { rating }) : this.reviewService.create({ recipeId: this.recipe.id, rating });
    request.subscribe({
      next: () => {
        this.reviewSuccess = existing ? 'Rating updated successfully.' : 'Rating submitted successfully.';
        this.loadReviews(this.recipe!.id);
      },
      error: error => {
        this.isReviewBusy = false;
        this.reviewError = typeof error.error?.title === 'string' ? error.error.title : 'Failed to submit rating. Please try again.';
      }
    });
  }

  resolveImageUrl(path: string | null | undefined): string {
    return resolveAssetUrl(path, API_BASE_URL);
  }

  onImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith('/assets/recipe-placeholder.webp')) image.src = '/assets/recipe-placeholder.webp';
  }

  canManageRecipe(): boolean {
    const userId = this.auth.getCurrentUserId();
    return !!this.recipe && this.auth.isLoggedIn() && (this.auth.canManageRecipes() ||
      (this.auth.isOperator() && !!userId && userId === this.recipe.author?.id));
  }

  editRecipe(): void {
    this.enterEditMode(true);
  }

  enterEditMode(updateUrl = true): void {
    if (!this.recipe || !this.canManageRecipe()) {
      return;
    }

    this.editRecipeModel = RecipeFormMapper.fromRecipe(this.recipe);
    this.editError = '';
    this.isEditMode = true;


    if (updateUrl) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { edit: 'true' },
        queryParamsHandling: 'merge'
      });
    }
  }

  cancelEdit(): void {
    this.isEditMode = false;
    this.editRecipeModel = null;
    this.editError = '';
    this.removeEditQueryParam();
  }

  onEditCuisineChange(): void {
    if (!this.editRecipeModel) {
      return;
    }

    this.editRecipeModel.regionId = null;
    this.regions = [];

  }

  addIngredient(): void {
    if (this.editRecipeModel && this.editRecipeModel.ingredients.length < 100) {
      this.editRecipeModel.ingredients.push({ name: '', quantity: '' });
    }
  }

  removeIngredient(index: number): void {
    if (this.editRecipeModel && this.editRecipeModel.ingredients.length > 1) {
      this.editRecipeModel.ingredients.splice(index, 1);
    }
  }

  addStep(): void {
    if (!this.editRecipeModel || this.editRecipeModel.steps.length >= 100) {
      return;
    }

    this.editRecipeModel.steps.push({
      stepNumber: this.editRecipeModel.steps.length + 1,
      instruction: ''
    });
  }

  removeStep(index: number): void {
    if (this.editRecipeModel && this.editRecipeModel.steps.length > 1) {
      this.editRecipeModel.steps.splice(index, 1);
      this.renumberEditSteps();
    }
  }

  saveRecipe(): void {
    if (!this.recipe || !this.editRecipeModel) {
      return;
    }

    const payload = this.buildUpdatePayload();

    if (!payload) {
      return;
    }

    this.isSaving = true;
    this.recipeService.update(this.recipe.id, payload).subscribe({
      next: updated => {
        if (this.recipe?.videoUrl !== updated.videoUrl) this.resetVideo();
        this.recipe = updated;
        this.videoInput = updated.videoUrl ?? '';
        this.isLiked = !!updated.isLikedByCurrentUser;
        this.likeCount = Math.max(0, updated.likeCount || 0);
        this.isSaving = false;
        this.isEditMode = false;
        this.editRecipeModel = null;
        this.toastr.success('Recipe updated successfully');
        this.removeEditQueryParam();
      },
      error: error => {
        this.editError = this.getApiError(error, 'Failed to update recipe.');
        this.isSaving = false;
      }
    });
  }

  deleteRecipe(): void {
    if (!this.recipe || !confirm(`Delete ${this.recipe.title}?`)) {
      return;
    }

    this.isDeleting = true;
    this.recipeService.delete(this.recipe.id).subscribe({
      next: () => {
        this.toastr.success('Recipe deleted successfully');
        this.router.navigate(['/recipes']);
      },
      error: () => {
        this.toastr.error('Failed to delete recipe');
        this.isDeleting = false;
      }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.actionsOpen && !this.element.nativeElement.querySelector('.actions-menu-wrapper')?.contains(event.target as Node)) {
      this.actionsOpen = false;
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (this.actionsOpen) {
      event.preventDefault();
      this.actionsOpen = false;
      this.element.nativeElement.querySelector<HTMLButtonElement>('.actions-trigger')?.focus();
    }
  }

  toggleFavorite(): void {
    if (this.isFavoriteBusy) return;
    if (!this.recipe || !this.auth.hasStoredSession()) {
      if (this.recipe) this.authRequired.open('save recipes');
      return;
    }

    const recipeId = this.recipe.id;
    this.isFavoriteBusy = true;
    const wasFavorite = this.isFavorite;
    this.isFavorite = !wasFavorite;

    const request = wasFavorite
      ? this.favoriteService.remove(recipeId)
      : this.favoriteService.add(recipeId);

    request.subscribe({
      next: () => { this.isFavoriteBusy = false; },
      error: () => {
        this.isFavorite = wasFavorite;
        this.isFavoriteBusy = false;
        if (this.auth.hasStoredSession()) this.toastr.error('Failed to update favorite');
      }
    });
  }

  toggleLike(): void {
    if (this.isLikeBusy) {
      return;
    }

    if (!this.recipe || !this.auth.hasStoredSession()) {
      if (this.recipe) this.authRequired.open('like recipes');
      return;
    }

    this.isLikeBusy = true;
    const wasLiked = this.isLiked;
    const previousCount = Math.max(0, this.likeCount);
    this.isLiked = !wasLiked;
    this.likeCount = Math.max(0, previousCount + (wasLiked ? -1 : 1));
    const request = wasLiked ? this.likeService.unlike(this.recipe.id) : this.likeService.like(this.recipe.id);

    request.subscribe({
      next: () => {
        this.isLikeBusy = false;
      },
      error: () => {
        this.isLiked = wasLiked;
        this.likeCount = previousCount;
        if (this.auth.hasStoredSession()) this.toastr.error('Failed to update like');
        this.isLikeBusy = false;
      }
    });
  }

  submitComment(): void {
    if (!this.auth.hasStoredSession()) { this.authRequired.open('comment on recipes'); return; }
    if (!this.recipe) {
      return;
    }

    const content = this.newComment.trim();
    if (!content) {
      this.toastr.error('Comment is required');
      return;
    }

    this.commentService.create(this.recipe.id, { content }).subscribe({
      next: comment => {
        this.comments = [comment, ...this.comments];
        this.newComment = '';
      },
      error: error => { if (this.auth.hasStoredSession()) this.toastr.error(error?.error?.message || 'Failed to add comment'); }
    });
  }

  startEditComment(comment: RecipeComment): void {
    this.editingCommentId = comment.id;
    this.editingCommentContent = comment.content;
  }

  saveComment(comment: RecipeComment): void {
    const content = this.editingCommentContent.trim();
    if (!content) {
      this.toastr.error('Comment is required');
      return;
    }

    this.commentService.update(comment.id, { content }).subscribe({
      next: updated => {
        this.comments = this.comments.map(item => item.id === updated.id ? updated : item);
        this.editingCommentId = null;
        this.editingCommentContent = '';
      },
      error: () => this.toastr.error('Failed to update comment')
    });
  }

  deleteComment(comment: RecipeComment): void {
    this.commentService.delete(comment.id).subscribe({
      next: () => this.comments = this.comments.filter(item => item.id !== comment.id),
      error: () => this.toastr.error('Failed to delete comment')
    });
  }


  get orderedMedia(): RecipeMedia[] { return [...(this.recipe?.media ?? [])].filter(media => media.mediaType === RecipeMediaType.Image).sort((a, b) => a.sortOrder - b.sortOrder); }
  get activeMedia(): RecipeMedia | undefined { return this.orderedMedia.find(media => media.id === this.activeMediaId) ?? this.orderedMedia.find(media => media.isMain) ?? this.orderedMedia[0]; }
  selectMedia(media: RecipeMedia): void { this.activeMediaId = media.id; }
  onEditMediaSelected(event: Event): void {
    if (!this.recipe || this.isMediaChanging) return;
    const files = Array.from((event.target as HTMLInputElement).files ?? []); (event.target as HTMLInputElement).value = '';
    if (this.orderedMedia.length + files.length > 9) { this.editError = 'A recipe can have at most 9 photos.'; return; }
    for (const file of files) { if (!this.validEditMedia(file)) return; }
    this.isMediaChanging = true;
    const uploadNext = (index: number) => { if (index === files.length) { this.isMediaChanging = false; return; } this.recipeService.addMedia(this.recipe!.id, files[index]).subscribe({ next: media => { this.recipe = { ...this.recipe!, media: [...(this.recipe!.media ?? []), media] }; this.activeMediaId ??= media.id; uploadNext(index + 1); }, error: () => { this.editError = 'Failed to upload photo.'; this.isMediaChanging = false; } }); };
    uploadNext(0);
  }
  removeMedia(media: RecipeMedia): void { if (!this.recipe || this.isMediaChanging || this.orderedMedia.length <= 1) return; this.isMediaChanging = true; this.recipeService.removeMedia(this.recipe.id, media.id).subscribe({ next: () => this.reloadMedia(), error: () => { this.editError='Failed to remove photo.'; this.isMediaChanging=false; } }); }
  setMainMedia(media: RecipeMedia): void { if (!this.recipe || this.isMediaChanging || media.isMain) return; this.isMediaChanging=true; this.recipeService.setMainMedia(this.recipe.id,media.id).subscribe({ next:()=>this.reloadMedia(),error:()=>{this.editError='Failed to set cover.';this.isMediaChanging=false;} }); }
  moveMedia(media: RecipeMedia, direction: -1 | 1): void { if (!this.recipe || this.isMediaChanging) return; const items=this.orderedMedia; const index=items.findIndex(item=>item.id===media.id); const target=index+direction; if(target<0||target>=items.length)return; [items[index],items[target]]=[items[target],items[index]]; this.isMediaChanging=true; this.recipeService.reorderMedia(this.recipe.id,items.map(item=>item.id)).subscribe({next:()=>this.reloadMedia(),error:()=>{this.editError='Failed to reorder photos.';this.isMediaChanging=false;}}); }
  private reloadMedia(): void { if (!this.recipe) return; this.recipeService.getById(this.recipe.id).subscribe({ next: recipe => { this.recipe=recipe; const media=this.orderedMedia; this.activeMediaId=media.find(item=>item.isMain)?.id ?? media[0]?.id ?? null; this.isMediaChanging=false; }, error:()=>{this.editError='Photos changed, but could not refresh the gallery.';this.isMediaChanging=false;} }); }
  private validEditMedia(file: File): boolean { if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {this.editError='Choose a JPEG, PNG, or WebP image.';return false;} if(file.size>5*1024*1024){this.editError='Images must be 5 MB or smaller.';return false;}return true; }

  private loadEditLookups(): void {
    this.categoryService.getAll().subscribe({
      next: categories => this.categories = categories,
      error: () => this.toastr.error('Failed to load categories')
    });

    this.cuisineService.getAll().subscribe({
      next: cuisines => this.cuisines = cuisines,
      error: () => this.toastr.error('Failed to load cuisines')
    });
  }

  private loadEditRegions(cuisineId: string): void {
    if (!cuisineId) {
      this.regions = [];
      return;
    }

    this.cuisineService.getRegions(cuisineId).subscribe({
      next: regions => this.regions = regions,
      error: () => this.toastr.error('Failed to load regions')
    });
  }

  private createEditModel(recipe: Recipe): CreateRecipe {
    return {
      title: recipe.title,
      description: recipe.description,
      preparationTimeMinutes: recipe.preparationTimeMinutes,
      categoryId: recipe.categoryId,
      cuisineId: recipe.cuisineId,
      regionId: recipe.regionId || null,
      difficulty: recipe.difficulty,
      imageUrl: recipe.imageUrl || null,
      traditionalName: recipe.traditionalName || null,
      originDescription: recipe.originDescription || null,
      isTraditional: recipe.isTraditional,
      servingOccasion: recipe.servingOccasion || null,
      ingredients: recipe.ingredients?.length
        ? recipe.ingredients.map(ingredient => ({
          name: ingredient.name,
          quantity: ingredient.quantity
        }))
        : [{ name: '', quantity: '' }],
      steps: recipe.steps?.length
        ? recipe.steps.map(step => ({
          stepNumber: step.stepNumber,
          instruction: step.instruction
        }))
        : [{ stepNumber: 1, instruction: '' }]
    };
  }

  private buildUpdatePayload(): CreateRecipe | null {
    if (!this.editRecipeModel) {
      return null;
    }

    const result = RecipeFormMapper.toPayload(this.editRecipeModel);
    this.editError = result.error || "";
    return result.payload || null;
  }

  private renumberEditSteps(): void {
    if (this.editRecipeModel) {
      RecipeFormMapper.renumberSteps(this.editRecipeModel);
    }
  }

  private removeEditQueryParam(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { edit: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private toOptionalString(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private getApiError(error: any, fallback: string): string {
    const validationErrors = error?.error?.errors;

    if (validationErrors) {
      const firstError = Object.entries(validationErrors)
        .flatMap(([field, values]) => Array.isArray(values)
          ? values.map(value => ({ field, value }))
          : [])
        .find(item => typeof item.value === 'string' && !this.isTechnicalValidationMessage(item.field, item.value)) as { value: string } | undefined;

      if (firstError) {
        return firstError.value;
      }
    }

    if (typeof error?.error === 'string' && !this.isTechnicalValidationMessage('', error.error)) {
      return error.error;
    }

    if (typeof error?.error?.title === 'string' && !this.isTechnicalValidationMessage('', error.error.title)) {
      return error.error.title;
    }

    if (typeof error?.error?.message === 'string' && !this.isTechnicalValidationMessage('', error.error.message)) {
      return error.error.message;
    }

    return error?.status === 400 ? 'Please check the recipe information and try again.' : fallback;
  }

  private isTechnicalValidationMessage(field: string, message: string): boolean {
    const normalizedField = field.toLowerCase();
    const normalizedMessage = message.toLowerCase();

    return normalizedField === 'dto'
      || normalizedField === '$'
      || normalizedMessage === 'validation failed.'
      || normalizedMessage.includes('dto')
      || normalizedMessage.includes('json')
      || normalizedMessage.includes('json path')
      || normalizedMessage.includes('could not be converted')
      || normalizedMessage.includes('the input was not valid')
      || normalizedMessage.includes('system.');
  }

  difficultyLabel(): string {
    if (!this.recipe) {
      return '';
    }

    return this.recipe.difficulty === DifficultyLevel.Easy
      ? 'Easy'
      : this.recipe.difficulty === DifficultyLevel.Medium
        ? 'Medium'
        : 'Hard';
  }

  displayReviewAuthor(review: Review): string {
    return review.author?.displayName || 'Community cook';
  }

  canManageComment(comment: RecipeComment): boolean {
    const currentUserId = this.auth.getCurrentUserId();
    return this.auth.isAdmin() || (!!currentUserId && comment.author.id === currentUserId);
  }

  trackIngredient(index: number, _ingredient: unknown): number {
    return index;
  }

  trackStep(index: number, _step: unknown): number {
    return index;
  }

  trackReview(_index: number, review: Review): string {
    return review.id;
  }

  trackComment(_index: number, comment: RecipeComment): string {
    return comment.id;
  }
}
