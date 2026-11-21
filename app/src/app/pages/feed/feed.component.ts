
import { Component, OnInit, OnDestroy, ViewChild, ElementRef, ChangeDetectionStrategy, DestroyRef, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastrService } from '@openng/ngx-toastr';
import { FeedRecipe } from '../../models/feed.model';
import { Cuisine } from '../../models/cuisine.model';
import { CuisineService } from '../../services/cuisine.service';
import { API_BASE_URL } from '../../app-api.config';
import { resolveAssetUrl } from '../../core/utils/asset-url.util';
import { DifficultyLevel, Recipe } from '../../models/recipe.model';
import { FavoriteService } from '../../services/favorite.service';
import { FeedService } from '../../services/feed.service';
import { LikeService } from '../../services/like.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { FeedPostComponent } from '../../shared/components/feed-post/feed-post.component';
import { AuthService } from '../../services/auth.service';
import { AuthRequiredService } from '../../shared/components/auth-required-dialog/auth-required-dialog.component';

@Component({
    selector: 'app-feed',
    imports: [RouterModule, EmptyStateComponent, FeedPostComponent],
    templateUrl: './feed.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './feed.component.css'
})
export class FeedComponent implements OnInit, OnDestroy {
  recipes: Recipe[] = [];
  followedCuisines: Cuisine[] = [];
  availableCuisines: Cuisine[] = [];
  followingLoading = false;
  cuisinesLoading = false;
  followingError = false;
  cuisinesError = false;
  private readonly destroyRef = inject(DestroyRef);
  isLoading = false;
  loadError = false;
  currentPage = 1;
  pageSize = 10;
  totalPages = 0;
  totalItems = 0;
  busyLikes = new Set<string>();
  busyFavorites = new Set<string>();
  isLoadingMore = false;
  loadMoreError = false;
  private observer?: IntersectionObserver;
  private sentinel?: HTMLElement;
  private destroyed = false;

  @ViewChild('sentinel') set sentinelElement(element: ElementRef<HTMLElement> | undefined) {
    if (this.sentinel) this.observer?.unobserve(this.sentinel);
    this.sentinel = element?.nativeElement;
    if (this.sentinel && this.observer && !this.loadMoreError) this.observer.observe(this.sentinel);
  }

  constructor(
    private feedService: FeedService,
    private cuisineService: CuisineService,
    private likeService: LikeService,
    private favoriteService: FavoriteService,
    private toastr: ToastrService,
    private auth: AuthService,
    private authRequired: AuthRequiredService
  ) {}

  ngOnInit(): void {
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) this.loadMore();
      }, { rootMargin: '300px' });
    }
    this.loadFeed();
    this.loadFollowedCuisines();
    this.loadAvailableCuisines();
  }

  ngOnDestroy(): void { this.destroyed = true; this.observer?.disconnect(); }

  loadFollowedCuisines(): void {
    if (this.followingLoading) return;
    this.followingLoading = true;
    this.followingError = false;
    this.cuisineService.getFollowing().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cuisines => { this.followedCuisines = this.uniqueCuisines(cuisines); this.followingLoading = false; },
      error: () => { this.followingError = true; this.followingLoading = false; }
    });
  }

  loadAvailableCuisines(): void {
    if (this.cuisinesLoading) return;
    this.cuisinesLoading = true;
    this.cuisinesError = false;
    this.cuisineService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cuisines => { this.availableCuisines = this.uniqueCuisines(cuisines.filter(cuisine => cuisine.isActive)); this.cuisinesLoading = false; },
      error: () => { this.cuisinesError = true; this.cuisinesLoading = false; }
    });
  }

  get discoverCuisines(): Cuisine[] {
    if (this.followingLoading || this.followingError || this.cuisinesLoading || this.cuisinesError) return [];
    const followedIds = new Set(this.followedCuisines.map(cuisine => cuisine.id));
    return this.availableCuisines.filter(cuisine => !followedIds.has(cuisine.id)).slice(0, 5);
  }

  cuisineImage(cuisine: Cuisine): string {
    return resolveAssetUrl(cuisine.imageUrl, API_BASE_URL);
  }

  onCuisineImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (!image.src.endsWith('/assets/recipe-placeholder.webp')) image.src = '/assets/recipe-placeholder.webp';
  }

  private uniqueCuisines(cuisines: Cuisine[]): Cuisine[] {
    const ids = new Set<string>();
    return cuisines.filter(cuisine => {
      if (ids.has(cuisine.id)) return false;
      ids.add(cuisine.id);
      return true;
    });
  }

  loadFeed(): void {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = false;
    this.feedService.getFeed(this.currentPage, this.pageSize).subscribe({
      next: result => {
        this.recipes = result.items.map(item => this.toRecipe(item));
        this.totalItems = result.total;
        this.totalPages = result.totalPages;
        this.currentPage = result.page;
        this.pageSize = result.pageSize;
        this.isLoading = false;
      },
      error: () => {
        this.loadError = true;
        this.toastr.error('Failed to load feed');
        this.isLoading = false;
      }
    });
  }

  loadMore(): void {
    if (this.isLoading || this.isLoadingMore || this.loadMoreError || this.currentPage >= this.totalPages) return;
    this.fetchMore();
  }

  retryMore(): void {
    if (this.isLoadingMore) return;
    this.loadMoreError = false;
    this.fetchMore();
  }

  private fetchMore(): void {
    if (this.currentPage >= this.totalPages) return;
    this.isLoadingMore = true;
    if (this.sentinel) this.observer?.unobserve(this.sentinel);
    this.feedService.getFeed(this.currentPage + 1, this.pageSize).subscribe({
      next: result => {
        if (this.destroyed) return;
        this.recipes = [...this.recipes, ...result.items.map(item => this.toRecipe(item))];
        this.currentPage = result.page;
        this.totalPages = result.totalPages;
        this.totalItems = result.total;
        this.pageSize = result.pageSize;
        this.isLoadingMore = false;
        if (this.sentinel && this.currentPage < this.totalPages) this.observer?.observe(this.sentinel);
      },
      error: () => {
        if (this.destroyed) return;
        this.isLoadingMore = false;
        this.loadMoreError = true;
      }
    });
  }

  toggleLike(recipe: Recipe): void {
    if (!this.auth.hasStoredSession()) { this.authRequired.open('like recipes'); return; }
    if (this.busyLikes.has(recipe.id)) {
      return;
    }

    this.busyLikes.add(recipe.id);
    const wasLiked = !!recipe.isLikedByCurrentUser;
    const previousCount = Math.max(0, recipe.likeCount || 0);
    recipe.isLikedByCurrentUser = !wasLiked;
    recipe.likeCount = Math.max(0, previousCount + (wasLiked ? -1 : 1));

    const request = wasLiked ? this.likeService.unlike(recipe.id) : this.likeService.like(recipe.id);

    request.subscribe({
      next: () => {
        this.busyLikes.delete(recipe.id);
      },
      error: () => {
        recipe.isLikedByCurrentUser = wasLiked;
        recipe.likeCount = previousCount;
        if (this.auth.hasStoredSession()) this.toastr.error('Failed to update like');
        this.busyLikes.delete(recipe.id);
      }
    });
  }

  toggleFavorite(recipe: Recipe): void {
    if (!this.auth.hasStoredSession()) { this.authRequired.open('save recipes'); return; }
    if (this.busyFavorites.has(recipe.id)) return;
    this.busyFavorites.add(recipe.id);
    const wasFavorite = !!recipe.isFavoriteByCurrentUser;
    const request = wasFavorite ? this.favoriteService.remove(recipe.id) : this.favoriteService.add(recipe.id);

    request.subscribe({
      next: () => {
        recipe.isFavoriteByCurrentUser = !wasFavorite;
        this.busyFavorites.delete(recipe.id);
      },
      error: () => { this.busyFavorites.delete(recipe.id); if (this.auth.hasStoredSession()) this.toastr.error('Failed to update saved recipe'); }
    });
  }

  trackRecipe(_index: number, recipe: Recipe): string {
    return recipe.id;
  }

  private toRecipe(item: FeedRecipe): Recipe {
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      preparationTimeMinutes: item.preparationTimeMinutes,
      categoryId: item.category.id,
      category: item.category.name,
      isFollowingCuisine: item.isFollowingCuisine,
      cuisineId: item.cuisine.id,
      cuisineName: item.cuisine.name,
      cuisineSlug: item.cuisine.name.toLowerCase(),
      regionId: item.region?.id ?? null,
      regionName: item.region?.name ?? null,
      regionSlug: item.region?.name?.toLowerCase() ?? null,
      difficulty: item.difficulty || DifficultyLevel.Easy,
      author: item.author,
      imageUrl: item.imageUrl ?? undefined,
      isTraditional: item.isTraditional,
      ingredients: [],
      steps: [],
      likeCount: item.likeCount,
      commentCount: item.commentCount,
      isLikedByCurrentUser: item.isLikedByCurrentUser,
      isFavoriteByCurrentUser: item.isFavoriteByCurrentUser
    };
  }
}
