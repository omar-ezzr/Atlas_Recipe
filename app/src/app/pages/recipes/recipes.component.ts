import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ElementRef, ViewChild, signal, inject, DestroyRef } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Difficulty, DifficultyLevel, Recipe } from '../../models/recipe.model';
import { Category } from '../../models/category.model';
import { Cuisine } from '../../models/cuisine.model';
import { Region } from '../../models/region.model';
import { ActivatedRoute, Router } from '@angular/router';
import { RecipeService } from '../../services/recipe.service';
import { CategoryService } from '../../services/category.service';
import { CuisineService } from '../../services/cuisine.service';
import { AuthService } from '../../services/auth.service';
import { ToastrService } from '@openng/ngx-toastr';
import { FavoriteService } from '../../services/favorite.service';
import { LikeService } from '../../services/like.service';
import { API_BASE_URL } from '../../app-api.config';
import { resolveAssetUrl } from '../../core/utils/asset-url.util';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { RecipeCardComponent } from '../../shared/components/recipe-card/recipe-card.component';
import { RecipeCardSkeletonComponent } from '../../shared/components/recipe-card-skeleton/recipe-card-skeleton.component';
import { AuthRequiredService } from '../../shared/components/auth-required-dialog/auth-required-dialog.component';
const HERO_INTERVAL_MS = 6000;

interface HeroSlide {
  slug: string;
  cuisine: string;
  headline: string;
  description: string;
  badge: string;
  detail: string;
  flag: string;
  image: string;
  position?: string;
}

@Component({
    selector: 'app-recipes',
    imports: [FormsModule, RouterModule, EmptyStateComponent, RecipeCardComponent, RecipeCardSkeletonComponent],
    templateUrl: './recipes.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./recipes.component.css', './recipes-hero.css', './recipes-results.css']
})
export class RecipesComponent implements OnInit, OnDestroy {
  private authRequired = inject(AuthRequiredService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heroSlideMetadata: readonly HeroSlide[] = [
    { slug: 'moroccan', cuisine: 'Moroccan', headline: 'Discover the traditions of Moroccan cuisine.', description: 'Discover fragrant spices and dishes from Moroccan kitchens.', badge: 'A Taste of Morocco', detail: 'Warm spices and rich traditions.', flag: 'ma', image: '/assets/hero-moroccan.jpg' },
    { slug: 'italian', cuisine: 'Italian', headline: 'Discover the flavors of Italian cuisine.', description: 'Discover dishes, traditions, and cooking methods shared by Italian kitchens.', badge: 'A Taste of Italy', detail: 'Simple ingredients, unforgettable flavors.', flag: 'it', image: '/assets/hero-italian.jpg' },
    { slug: 'french', cuisine: 'French', headline: 'Discover the art of French cuisine.', description: 'Explore timeless dishes and traditions from French kitchens.', badge: 'A Taste of France', detail: 'A little artistry in every dish.', flag: 'fr', image: '/assets/hero-french.jpg', position: 'center 20%' },
    { slug: 'japanese', cuisine: 'Japanese', headline: 'Discover the harmony of Japanese cuisine.', description: 'Discover thoughtful flavors and traditions from Japan.', badge: 'A Taste of Japan', detail: 'Balance and beauty in every bite.', flag: 'jp', image: '/assets/hero-japanese.jpg' },
    { slug: 'indian', cuisine: 'Indian', headline: 'Discover the spices of India.', description: 'Explore vibrant spices and dishes shared across India.', badge: 'A Taste of India', detail: 'A world of spices and flavor.', flag: 'in', image: '/assets/hero-indian.jpg' },
    { slug: 'lebanese', cuisine: 'Lebanese', headline: 'Discover the warmth of Lebanese cuisine.', description: 'Share the bright flavors and generous traditions of Lebanon.', badge: 'A Taste of Lebanon', detail: 'Made for sharing around the table.', flag: 'lb', image: '/assets/hero-lebanese.jpg' },
    { slug: 'mexican', cuisine: 'Mexican', headline: 'Discover the bold flavors of Mexico.', description: 'Explore vibrant ingredients and beloved Mexican traditions.', badge: 'A Taste of Mexico', detail: 'Colorful dishes, bold flavors.', flag: 'mx', image: '/assets/hero-mexican.jpg', position: 'center 65%' },
    { slug: 'turkish', cuisine: 'Turkish', headline: 'Discover the richness of Turkish cuisine.', description: 'Explore the welcoming flavors and traditions of Turkey.', badge: 'A Taste of Turkey', detail: 'A table full of flavor and warmth.', flag: 'tr', image: '/assets/hero-turkish.jpg' }
  ];
  heroSlides: readonly HeroSlide[] = [];
  readonly heroSlideIndex = signal(0);
  loadedHeroSlides = new Set<number>();
  private readonly preloadedHeroImages = new Set<string>();
  private heroTimer?: ReturnType<typeof setInterval>;
  private motionPreference?: MediaQueryList;
  private readonly onMotionPreferenceChange = (): void => this.startHeroSlideshow();

  get heroSlide(): HeroSlide | undefined { return this.heroSlides[this.heroSlideIndex()]; }
  get reducedHeroMotion(): boolean { return this.motionPreference?.matches ?? false; }

  private startHeroSlideshow(): void {
    clearInterval(this.heroTimer);
    this.heroTimer = undefined;
    if (this.heroSlides.length < 2) return;
    this.preloadNextHeroImage();
    if (this.reducedHeroMotion) return;
    this.heroTimer = setInterval(() => this.moveHeroSlide(1), HERO_INTERVAL_MS);
  }

  moveHeroSlide(direction: number): void {
    if (this.heroSlides.length < 2) return;
    const nextIndex = (this.heroSlideIndex() + direction + this.heroSlides.length) % this.heroSlides.length;
    this.loadedHeroSlides.add(nextIndex);
    this.heroSlideIndex.set(nextIndex);
    this.preloadNextHeroImage();
  }

  private preloadNextHeroImage(): void {
    if (this.heroSlides.length < 2) return;
    const image = this.heroSlides[(this.heroSlideIndex() + 1) % this.heroSlides.length].image;
    const url = window.innerWidth > 900 ? image.replace('.jpg', '-large.jpg') : image;
    if (this.preloadedHeroImages.has(url)) return;
    this.preloadedHeroImages.add(url);
    const nextImage = new Image();
    nextImage.src = url;
  }

  ngOnDestroy(): void {
    clearInterval(this.heroTimer);
    clearTimeout(this.cuisineMeasureTimer);
    this.motionPreference?.removeEventListener('change', this.onMotionPreferenceChange);
  }


  // ========================
  //  DATA
  // ========================
  recipes: Recipe[] = [];
  filteredRecipes: Recipe[] = [];
  categories: Category[] = [];
  cuisines: Cuisine[] = [];
  followedCuisineIds = new Set<string>();
  busyCuisineIds = new Set<string>();
  isLoadingFollowing = false;
  followingLoadFailed = false;
  cuisineCanScrollLeft = false;
  cuisineCanScrollRight = false;
  @ViewChild('cuisineRail') private cuisineRail?: ElementRef<HTMLElement>;
  private cuisineMeasureTimer?: ReturnType<typeof setTimeout>;
  regions: Region[] = [];
  isLoading: boolean = false;
  favoriteRecipeIds = new Set<string>();
  busyLikes = new Set<string>();
  skeletonCards = Array(12).fill(0);
  recipeView: 'grid' | 'list' = 'grid';
  filtersOpen = false;

  // ========================
  //  FILTER STATE
  // ========================
  searchTerm: string = '';
  selectedCategory: string = '';
  selectedCuisine: string = '';
  selectedRegion: string = '';
  isTraditionalOnly = false;
  selectedDifficulty: Difficulty | '' = '';
  private searchSubject = new Subject<string>();


  // ========================
  // pagination
  // ========================

  currentPage: number = 1;
pageSize: number = 10;
totalItems: number = 0;
totalPages: number = 0;
sortBy: string = '';
visiblePages: (number | string)[] = [];


constructor(
  private recipeService: RecipeService,
  private categoryService: CategoryService,
  private cuisineService: CuisineService,
  public auth: AuthService,
  private route: ActivatedRoute,
  private router: Router,
  private toastr: ToastrService,
    private favoriteService: FavoriteService,
    private likeService: LikeService

) {}

  // ========================
  // INIT
  // ========================
ngOnInit() {
  this.motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  this.motionPreference?.addEventListener('change', this.onMotionPreferenceChange);
  this.loadCategories();
  this.loadCuisines();
  this.loadFollowedCuisines();

  this.route.queryParams.subscribe(params => {

    this.currentPage = +params['page'] || 1;

    this.searchTerm = params['search'] || '';

    this.selectedCategory = params['categoryId'] || '';
    this.selectedCuisine = params['cuisineId'] || '';
    this.selectedRegion = '';
    this.isTraditionalOnly = params['isTraditional'] === 'true';

    this.selectedDifficulty = this.toDifficulty(params['difficulty']);

    this.sortBy = params['sortBy'] || '';

    this.pageSize = +params['pageSize'] || 10;


    this.loadRecipes();
    this.loadFavorites();
  });

  this.searchSubject
    .pipe(
      debounceTime(400),
      distinctUntilChanged()
    )
    .subscribe(() => {

      this.currentPage = 1;

      this.updateQueryParams();
    });
}

loadRecipes() {

  this.isLoading = true;

const params = {
  page: this.currentPage,
  pageSize: this.pageSize,
  search: this.searchTerm || undefined,
  difficulty: this.selectedDifficulty || undefined,
  categoryId: this.selectedCategory || undefined,
  cuisineId: this.selectedCuisine || undefined,
  isTraditional: this.isTraditionalOnly ? true : undefined,
  sortBy: this.sortBy || undefined
};
  this.recipeService.getPaged(params).subscribe({

    next: (res) => {

      this.recipes = res.items;
      this.filteredRecipes = res.items;


      this.totalItems = res.total;
      this.currentPage = res.page;
      this.pageSize = res.pageSize;
      this.totalPages = res.totalPages;

      this.generateVisiblePages();

      this.isLoading = false;
    },

    error: (error) => {
  this.toastr.error(this.getApiError(error, 'Failed to load recipes'));
  this.isLoading = false;
}
  });
}


updateQueryParams() {

  this.router.navigate([], {
    relativeTo: this.route,
    queryParams: {
      page: this.currentPage,
      search: this.searchTerm || null,
      categoryId: this.selectedCategory || null,
      cuisineId: this.selectedCuisine || null,
      regionId: null,
      isTraditional: this.isTraditionalOnly ? true : null,
      difficulty: this.selectedDifficulty || null,
      sortBy: this.sortBy || null,
      pageSize: this.pageSize
    },
    queryParamsHandling: 'merge'
  });
}


generateVisiblePages() {

  const pages: (number | string)[] = [];

  if (this.totalPages <= 7) {
    for (let i = 1; i <= this.totalPages; i++) {
      pages.push(i);
    }
  }
  else {

    // START
    if (this.currentPage <= 4) {
      pages.push(1, 2, 3, 4, 5, '...', this.totalPages);
    }

    // END
    else if (this.currentPage >= this.totalPages - 3) {
      pages.push(
        1,
        '...',
        this.totalPages - 4,
        this.totalPages - 3,
        this.totalPages - 2,
        this.totalPages - 1,
        this.totalPages
      );
    }

    // MIDDLE
    else {
      pages.push(
        1,
        '...',
        this.currentPage - 1,
        this.currentPage,
        this.currentPage + 1,
        '...',
        this.totalPages
      );
    }
  }

  this.visiblePages = pages;
}
  loadCategories() {
    this.categoryService.getAll().subscribe({
      next: (data) => this.categories = data,
error: () => {
  this.toastr.error('Failed to load categories');
}    });
  }

  loadFollowedCuisines(): void {
    if (!this.auth.isLoggedIn()) return;
    this.isLoadingFollowing = true;
    this.followingLoadFailed = false;
    this.cuisineService.getFollowing().subscribe({
      next: cuisines => {
        this.followedCuisineIds = new Set(cuisines.map(cuisine => cuisine.id));
        this.isLoadingFollowing = false;
      },
      error: () => {
        this.isLoadingFollowing = false;
        this.followingLoadFailed = true;
        this.toastr.error('Failed to load followed cuisines');
      }
    });
  }

  toggleCuisineFollow(id: string): void {
    if (!this.auth.hasStoredSession()) { this.authRequired.open('follow cuisines'); return; }
    if (this.isLoadingFollowing || this.followingLoadFailed || this.busyCuisineIds.has(id)) return;
    const following = this.followedCuisineIds.has(id);
    this.busyCuisineIds.add(id);
    const request = following ? this.cuisineService.unfollow(id) : this.cuisineService.follow(id);
    request.subscribe({
      next: () => {
        if (following) this.followedCuisineIds.delete(id);
        else this.followedCuisineIds.add(id);
        this.busyCuisineIds.delete(id);
      },
      error: () => {
        this.busyCuisineIds.delete(id);
        if (this.auth.hasStoredSession()) this.toastr.error('Failed to update cuisine follow');
      }
    });
  }

  loadCuisines() {
    this.cuisineService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.cuisines = data;
        const activeSlugs = new Set(data.filter(cuisine => cuisine.isActive).map(cuisine => cuisine.slug.toLowerCase()));
        this.heroSlides = this.heroSlideMetadata.filter(slide => activeSlugs.has(slide.slug));
        this.heroSlideIndex.set(0);
        this.loadedHeroSlides = new Set(this.heroSlides.length ? [0] : []);
        this.startHeroSlideshow();
        clearTimeout(this.cuisineMeasureTimer);
        this.cuisineMeasureTimer = setTimeout(() => {
          if (this.cuisineRail) this.updateCuisineArrows(this.cuisineRail.nativeElement);
          else this.cuisineCanScrollLeft = this.cuisineCanScrollRight = false;
        });
      },
      error: () => {
        this.toastr.error('Failed to load cuisines');
      }
    });
  }

  loadRegions(cuisineId: string) {
    this.cuisineService.getRegions(cuisineId).subscribe({
      next: (data) => this.regions = data,
      error: () => {
        this.toastr.error('Failed to load regions');
      }
    });
  }

  // ========================
  //  FILTER LOGIC (FIXED)
  // ========================


applyFilters() {
  this.currentPage = 1;
  this.updateQueryParams();
}

onCuisineFilterChange() {
  this.selectedRegion = '';
  this.currentPage = 1;


  this.updateQueryParams();
}

selectCuisine(cuisineId: string) {
  this.selectedCuisine = cuisineId;
  this.onCuisineFilterChange();
}

updateCuisineArrows(rail: HTMLElement): void {
  this.cuisineCanScrollLeft = rail.scrollLeft > 1;
  this.cuisineCanScrollRight = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1;
}

scrollCuisines(rail: HTMLElement, direction: number): void {
  rail.scrollBy({ left: direction * Math.max(rail.clientWidth * 0.75, 150) });
}

onCuisineImageError(event: Event, cuisine: Cuisine): void {
  const image = event.target as HTMLImageElement;
  if (image.dataset['fallback'] === 'placeholder') return;
  if (image.dataset['fallback'] || !cuisine.imageUrl) {
    image.dataset['fallback'] = 'placeholder';
    image.src = '/assets/recipe-placeholder.webp';
    return;
  }
  image.dataset['fallback'] = 'cuisine';
  image.src = this.cuisineFallbackImage(cuisine);
}

cuisineFallbackImage(cuisine: Cuisine): string {
  const knownCuisines = ['french', 'indian', 'international', 'italian', 'japanese', 'lebanese', 'mexican', 'moroccan', 'turkish'];
  return knownCuisines.includes(cuisine.slug) ? `/assets/hero-${cuisine.slug}.jpg` : '/assets/recipe-placeholder.webp';
}

clearCuisineFilter() {
  this.selectedCuisine = '';
  this.onCuisineFilterChange();
}

clearAllFilters() {
  this.searchTerm = '';
  this.selectedCategory = '';
  this.selectedCuisine = '';
  this.selectedRegion = '';
  this.selectedDifficulty = '';
  this.isTraditionalOnly = false;
  this.sortBy = '';
  this.currentPage = 1;
  this.regions = [];
  this.updateQueryParams();
}

clearSearch() {
  this.searchTerm = '';
  this.onSearchChange();
}

toggleFilters() {
  this.filtersOpen = !this.filtersOpen;
}

onRegionFilterChange() {
  this.currentPage = 1;
  this.updateQueryParams();
}

onTraditionalFilterChange() {
  this.currentPage = 1;
  this.updateQueryParams();
}


goToPage(page: number) {
  if (page < 1 || page > this.totalPages) return;

  this.currentPage = page;
this.updateQueryParams();
}


onSearchChange() {
  this.searchSubject.next(this.searchTerm);
}

// ========================
// EDIT
// ========================

editRecipe(recipe: Recipe): void {
  if (!this.canManageRecipe(recipe)) {
    this.toastr.error('Only admins can edit recipes.');

    return;
  }

  this.router.navigate(
    ['/recipes', recipe.id],
    { queryParams: { edit: 'true' } }
  );
}


// ========================
// DELETE (OPTIMISTIC)
// ========================

deleteRecipe(recipeOrId: Recipe | string) {
  const id = typeof recipeOrId === 'string' ? recipeOrId : recipeOrId.id;
  const recipe = this.recipes.find(r => r.id === id);

  if (recipe && !this.canManageRecipe(recipe)) {
    this.toastr.error('Only admins can delete recipes.');

    return;
  }

  if (!confirm('Delete this recipe?')) return;

  // BACKUP
  const previousRecipes = [...this.filteredRecipes];

  // OPTIMISTIC UI UPDATE
  this.filteredRecipes =
    this.filteredRecipes.filter(r => r.id !== id);

  this.recipes =
    this.recipes.filter(r => r.id !== id);

  this.totalItems--;

  this.totalPages = Math.ceil(this.totalItems / this.pageSize);

  this.generateVisiblePages();

  // API CALL
  this.recipeService.delete(id).subscribe({

    next: () => {

      this.toastr.success('Recipe deleted successfully');
    },

    error: (error) => {

      // ROLLBACK
      this.filteredRecipes = previousRecipes;
      this.recipes = previousRecipes;

      this.totalItems++;

      this.totalPages = Math.ceil(this.totalItems / this.pageSize);

      this.generateVisiblePages();

      this.toastr.error(this.getApiError(error, 'Failed to delete recipe'));
    }
  });
}



loadFavorites(): void {
  if (!this.auth.isLoggedIn()) return;
  this.favoriteService.getMine().subscribe({
    next: favorites => {
      this.favoriteRecipeIds = new Set(
        favorites.map(favorite => favorite.recipeId)
      );
    },
    error: error => {
      this.toastr.error(this.getApiError(error, 'Failed to load favorites'));
    }
  });
}

isFavorite(recipeId: string): boolean {
  return this.favoriteRecipeIds.has(recipeId);
}

canManageRecipe(recipe: Recipe): boolean {
  return this.auth.canManageRecipes();
}

difficultyLabel(value: DifficultyLevel): Difficulty {
  switch (value) {
    case DifficultyLevel.Easy:
      return 'Easy';
    case DifficultyLevel.Medium:
      return 'Medium';
    case DifficultyLevel.Hard:
      return 'Hard';
    default:
      return 'Easy';
  }
}

difficultyValue(value: Difficulty): DifficultyLevel {
  return DifficultyLevel[value];
}

resolveImageUrl(path: string | null | undefined): string {
  return resolveAssetUrl(path, API_BASE_URL);
}

toggleFavorite(recipeId: string, event?: Event): void {
  event?.stopPropagation();
  if (!this.auth.hasStoredSession()) { this.authRequired.open('save recipes'); return; }

  const wasFavorite = this.isFavorite(recipeId);
  const updatedFavorites = new Set(this.favoriteRecipeIds);

  if (wasFavorite) {
    updatedFavorites.delete(recipeId);
    this.favoriteRecipeIds = updatedFavorites;

    this.favoriteService.remove(recipeId).subscribe({
      error: error => {
        updatedFavorites.add(recipeId);
        this.favoriteRecipeIds = new Set(updatedFavorites);
        if (this.auth.hasStoredSession()) this.toastr.error(this.getApiError(error, 'Failed to update favorite'));
      }
    });

    return;
  }

  updatedFavorites.add(recipeId);
  this.favoriteRecipeIds = updatedFavorites;

  this.favoriteService.add(recipeId).subscribe({
    error: error => {
      updatedFavorites.delete(recipeId);
      this.favoriteRecipeIds = new Set(updatedFavorites);
      if (this.auth.hasStoredSession()) this.toastr.error(this.getApiError(error, 'Failed to update favorite'));
    }
  });
}

toggleFavoriteRecipe(recipe: Recipe): void {
  this.toggleFavorite(recipe.id);
}

toggleLikeRecipe(recipe: Recipe): void {
  if (!this.auth.hasStoredSession()) {
    this.authRequired.open('like recipes');
    return;
  }

  if (this.busyLikes.has(recipe.id)) {
    return;
  }

  this.busyLikes.add(recipe.id);
  const wasLiked = !!recipe.isLikedByCurrentUser;
  const previousCount = Math.max(0, recipe.likeCount || 0);

  recipe.isLikedByCurrentUser = !wasLiked;
  recipe.likeCount = Math.max(0, previousCount + (wasLiked ? -1 : 1));

  const request = wasLiked
    ? this.likeService.unlike(recipe.id)
    : this.likeService.like(recipe.id);

  request.subscribe({
    next: () => {
      this.busyLikes.delete(recipe.id);
    },
    error: error => {
      recipe.isLikedByCurrentUser = wasLiked;
      recipe.likeCount = previousCount;
      this.busyLikes.delete(recipe.id);
      if (this.auth.hasStoredSession()) this.toastr.error(this.getApiError(error, 'Failed to update like'));
    }
  });
}

trackRecipe(_index: number, recipe: Recipe): string {
  return recipe.id;
}

trackCuisine(_index: number, cuisine: Cuisine): string {
  return cuisine.id;
}

trackRegion(_index: number, region: Region): string {
  return region.id;
}

trackPage(index: number, page: number | string): number | string {
  return page === '...' ? `ellipsis-${index}` : page;
}

private getApiError(error: any, fallback: string): string {
  const validationErrors = error?.error?.errors;

  if (validationErrors) {
    const firstError = Object.values(validationErrors)
      .flat()
      .find((message): message is string => typeof message === 'string');

    if (firstError) {
      return firstError;
    }
  }

  if (typeof error?.error === 'string') {
    return error.error;
  }

  if (typeof error?.error?.title === 'string') {
    return error.error.title;
  }

  if (typeof error?.error?.message === 'string') {
    return error.error.message;
  }

  return fallback;
}

private toDifficulty(value: string | undefined): Difficulty | '' {
  return value === 'Easy' || value === 'Medium' || value === 'Hard'
    ? value
    : '';
}


}
