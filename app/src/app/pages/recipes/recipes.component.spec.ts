import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { activatedRouteStub } from '../../testing/route.stub';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { of, throwError } from 'rxjs';
import { RecipesComponent } from './recipes.component';
import { RecipeService } from '../../services/recipe.service';
import { CategoryService } from '../../services/category.service';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';
import { CuisineService } from '../../services/cuisine.service';
import { AuthRequiredService } from '../../shared/components/auth-required-dialog/auth-required-dialog.component';
import { LikeService } from '../../services/like.service';
import { DifficultyLevel, Recipe } from '../../models/recipe.model';

describe('RecipesComponent', () => {
  let component: RecipesComponent;
  let fixture: ComponentFixture<RecipesComponent>;
  let recipeService: jasmine.SpyObj<RecipeService>;
  let auth: jasmine.SpyObj<AuthService>;
  let favoriteService: jasmine.SpyObj<FavoriteService>;
  let router: Router;

  const heroCuisines = ['moroccan', 'italian', 'french', 'japanese', 'indian', 'lebanese', 'mexican', 'turkish'].map((slug, index) => ({
    id: index === 0 ? 'cuisine-1' : slug, name: slug, slug, countryCode: 'MA', isActive: true
  }));

  const recipe: Recipe = {
    id: 'recipe-1',
    title: 'Soup',
    description: 'Warm',
    preparationTimeMinutes: 20,
    categoryId: 'cat-1',
    category: 'Dinner',
    cuisineId: 'cuisine-1',
    cuisineName: 'Moroccan',
    cuisineSlug: 'moroccan',
    regionId: 'region-1',
    regionName: 'Souss-Massa',
    regionSlug: 'souss-massa',
    difficulty: DifficultyLevel.Medium,
    author: { id: 'user-1', displayName: 'User' },
    imageUrl: '',
    isTraditional: true,
    ingredients: [{ name: 'Salt', quantity: '1 tsp' }],
    steps: [{ stepNumber: 1, instruction: 'Cook' }]
  };

  beforeEach(async () => {
    recipeService = jasmine.createSpyObj<RecipeService>('RecipeService', [
      'getPaged',
      'delete',
    ]);
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'isAdmin',
      'isLoggedIn',
      'hasStoredSession',
      'canManageRecipes',
      'getCurrentUserId'
    ]);
    favoriteService = jasmine.createSpyObj<FavoriteService>('FavoriteService', ['getMine', 'add', 'remove']);

    recipeService.getPaged.and.returnValue(of({
      items: [recipe],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1
    }));
    favoriteService.getMine.and.returnValue(of([]));
    auth.isAdmin.and.returnValue(false);
    auth.isLoggedIn.and.returnValue(true);
    auth.hasStoredSession.and.returnValue(true);
    auth.canManageRecipes.and.returnValue(false);
    auth.getCurrentUserId.and.returnValue('user-1');

    await TestBed.configureTestingModule({
      imports: [RecipesComponent],
      providers: [
        provideRouter([]),
        { provide: RecipeService, useValue: recipeService },
        { provide: CategoryService, useValue: { getAll: () => of([]) } },
        { provide: CuisineService, useValue: { getFollowing: () => of([]), follow: () => of(void 0), unfollow: () => of(void 0), getAll: () => of(heroCuisines), getRegions: () => of([{ id: 'region-1', name: 'Souss-Massa', slug: 'souss-massa', cuisineId: 'cuisine-1', cuisineName: 'Moroccan', isActive: true }]) } },
        { provide: AuthService, useValue: auth },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: LikeService, useValue: { like: () => of(void 0), unlike: () => of(void 0) } },
        { provide: ActivatedRoute, useValue: { ...activatedRouteStub, queryParams: of({}) } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning', 'info']) }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(RecipesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function restartHero(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(RecipesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('prompts guests before like, save and follow', () => {
    const prompt = spyOn(TestBed.inject(AuthRequiredService), 'open');
    auth.isLoggedIn.and.returnValue(false);
    auth.hasStoredSession.and.returnValue(false);
    component.toggleLikeRecipe(recipe);
    component.toggleFavorite(recipe.id);
    component.toggleCuisineFollow('cuisine-1');
    expect(prompt.calls.allArgs()).toEqual([['like recipes'], ['save recipes'], ['follow cuisines']]);
    expect(favoriteService.add).not.toHaveBeenCalled();
  });

  it('lets an expired stored session reach the protected action without a guest dialog', () => {
    const prompt = spyOn(TestBed.inject(AuthRequiredService), 'open');
    const likes = TestBed.inject(LikeService);
    const like = spyOn(likes, 'like').and.returnValue(of(void 0));
    auth.isLoggedIn.and.returnValue(false);
    auth.hasStoredSession.and.returnValue(true);
    component.toggleLikeRecipe({ ...recipe, isLikedByCurrentUser: false });
    expect(like).toHaveBeenCalledWith(recipe.id);
    expect(prompt).not.toHaveBeenCalled();
  });

  it('loads cuisine follows and toggles them without navigating', () => {
    const service = TestBed.inject(CuisineService);
    const cuisine = { id: 'cuisine-1', name: 'Moroccan', slug: 'moroccan', countryCode: 'MA', isActive: true };
    spyOn(service, 'getFollowing').and.returnValue(of([cuisine]));
    const unfollow = spyOn(service, 'unfollow').and.returnValue(of(void 0));
    const follow = spyOn(service, 'follow').and.returnValue(of(void 0));
    component.loadFollowedCuisines();
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.cuisine-follow') as HTMLButtonElement;
    expect(button.textContent).toContain('Following');
    button.click();
    fixture.detectChanges();
    expect(unfollow).toHaveBeenCalledWith('cuisine-1');
    expect(button.textContent).toContain('Follow');
    button.click();
    fixture.detectChanges();
    expect(follow).toHaveBeenCalledWith('cuisine-1');
    expect(button.textContent).toContain('Following');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('ignores duplicate follow requests and keeps state on errors', () => {
    const service = TestBed.inject(CuisineService);
    const follow = spyOn(service, 'follow').and.returnValue(throwError(() => new Error('failed')));
    component.busyCuisineIds.add('cuisine-1');
    component.toggleCuisineFollow('cuisine-1');
    expect(follow).not.toHaveBeenCalled();
    component.busyCuisineIds.clear();
    component.toggleCuisineFollow('cuisine-1');
    expect(component.followedCuisineIds.has('cuisine-1')).toBeFalse();
    expect(component.busyCuisineIds.has('cuisine-1')).toBeFalse();
  });

  it('renders cuisine names and actual counts, and keeps selection and clearing connected to filters', () => {
    component.cuisines = [
      { id: 'fr', name: 'French', slug: 'french', countryCode: 'FR', isActive: true, recipeCount: 1 },
      { id: 'in', name: 'Indian', slug: 'indian', countryCode: 'IN', isActive: true, recipeCount: 0 },
      { id: 'jp', name: 'Japanese', slug: 'japanese', countryCode: 'JP', isActive: true }
    ];
    fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.culture-tile') as NodeListOf<HTMLButtonElement>;
    expect(cards.length).toBe(3);
    expect(cards[0].textContent).toContain('1 recipe');
    expect(cards[0].textContent).not.toContain('FR');
    expect(cards[1].textContent).toContain('0 recipes');
    expect(cards[2].querySelector('span')).toBeNull();
    cards[0].click();
    fixture.detectChanges();
    expect(cards[0].getAttribute('aria-pressed')).toBe('true');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: jasmine.objectContaining({ cuisineId: 'fr' }) }));
    (fixture.nativeElement.querySelector('.culture-section .btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedCuisine).toBe('');
    expect(cards[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('scrolls the cuisine rail without selecting a cuisine', () => {
    const rail = document.createElement('div');
    const scroll = spyOn(rail, 'scrollBy');
    component.scrollCuisines(rail, 1);
    expect(scroll.calls.count()).toBe(1);
    expect(scroll.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ left: 150 }));
    component.scrollCuisines(rail, -1);
    expect(scroll.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ left: -150 }));
    expect(component.selectedCuisine).toBe('');
  });

  it('measures loaded cuisines and updates arrow buttons on scroll and resize', fakeAsync(() => {
    const service = TestBed.inject(CuisineService);
    const cuisine = { id: 'fr', name: 'French', slug: 'french', countryCode: 'FR', isActive: true };
    spyOn(service, 'getAll').and.returnValue(of([cuisine, { ...cuisine, id: 'in' }]));
    component.loadCuisines();
    fixture.detectChanges();
    const rail = fixture.nativeElement.querySelector('.culture-rail') as HTMLElement;
    let width = 200;
    let position = 0;
    Object.defineProperties(rail, {
      clientWidth: { get: () => width },
      scrollWidth: { get: () => 400 },
      scrollLeft: { get: () => position }
    });
    const scroll = spyOn(rail, 'scrollBy');
    tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.culture-arrow-left')).toBeNull();
    (fixture.nativeElement.querySelector('.culture-arrow-right') as HTMLButtonElement).click();
    expect(scroll.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ left: 150 }));
    position = 200;
    rail.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.culture-arrow-right')).toBeNull();
    (fixture.nativeElement.querySelector('.culture-arrow-left') as HTMLButtonElement).click();
    expect(scroll.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ left: -150 }));
    position = 0;
    width = 400;
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.culture-arrow').length).toBe(0);
    fixture.destroy();
  }));

  it('displays all active cuisines in order every six seconds and wraps', fakeAsync(() => {
    restartHero();
    component.selectedCuisine = 'cuisine-1';
    const requests = recipeService.getPaged.calls.count();
    const order = ['Moroccan', 'Italian', 'French', 'Japanese', 'Indian', 'Lebanese', 'Mexican', 'Turkish', 'Moroccan'];
    expect(component.heroSlide?.cuisine).toBe(order[0]);
    tick(5999);
    expect(component.heroSlide?.cuisine).toBe(order[0]);
    for (let i = 1; i < order.length; i++) {
      tick(i === 1 ? 1 : 6000);
      expect(component.heroSlide?.cuisine).toBe(order[i]);
    }
    expect(component.selectedCuisine).toBe('cuisine-1');
    expect(recipeService.getPaged.calls.count()).toBe(requests);
    fixture.destroy();
  }));

  it('renders matching background, text, flag and badge for each slide', fakeAsync(() => {
    restartHero();
    const hero = fixture.nativeElement.querySelector('.recipes-hero') as HTMLElement;
    for (let i = 0; i < 8; i++) {
      fixture.detectChanges();
      const slide = component.heroSlide!;
      expect(hero.querySelector('h1')?.textContent).toContain(slide.headline);
      expect(hero.querySelector('.body-copy')?.textContent).toContain(slide.description);
      expect((hero.querySelector('.hero-background.is-active') as HTMLElement).style.getPropertyValue('--hero-image')).toContain(slide.image);
      expect(hero.querySelector('.hero-badge strong')?.textContent).toContain(slide.badge);
      expect(hero.querySelector('.hero-badge small')?.textContent).toContain(slide.detail);
      expect(hero.querySelector('.hero-flag')?.getAttribute('src')).toBe('/assets/flag-' + slide.flag + '.svg');
      tick(6000);
    }
    fixture.destroy();
  }));

  it('uses distinct active slugs and excludes International', () => {
    const service = TestBed.inject(CuisineService);
    spyOn(service, 'getAll').and.returnValue(of([
      heroCuisines[0], heroCuisines[0], { ...heroCuisines[1], isActive: false },
      { ...heroCuisines[2], slug: 'international' }, heroCuisines[3]
    ]));
    component.loadCuisines();
    expect(component.heroSlides.map(slide => slide.cuisine)).toEqual(['Moroccan', 'Japanese']);
    expect(component.heroSlide?.cuisine).toBe('Moroccan');
  });

  it('cleans up the interval and continues despite missing images', fakeAsync(() => {
    restartHero();
    const slides = component.heroSlides as unknown as { image: string }[];
    slides[1].image = '/assets/missing-image.jpg';
    tick(6000);
    expect(component.heroSlide?.cuisine).toBe('Italian');
    tick(6000);
    expect(component.heroSlide?.cuisine).toBe('French');
    fixture.destroy();
    tick(6000);
    expect(component.heroSlide?.cuisine).toBe('French');
  }));

  it('rotates automatically with reduced motion enabled', fakeAsync(() => {
    fixture.destroy();
    const media = { matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList;
    spyOn(window, 'matchMedia').and.returnValue(media);
    fixture = TestBed.createComponent(RecipesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    tick(6000);
    expect(component.heroSlide?.cuisine).toBe('Italian');
    tick(6000);
    expect(component.heroSlide?.cuisine).toBe('French');
    fixture.destroy();
  }));

  it('retains the background fade when normal motion is enabled', () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const background = fixture.nativeElement.querySelector('.hero-background.is-active') as HTMLElement;
    expect(getComputedStyle(background).transitionDuration).toBe('1s');
    fixture.nativeElement.remove();
  });

  it('does not render slideshow navigation or playback controls', () => {
    const hero = fixture.nativeElement.querySelector('.recipes-hero') as HTMLElement;
    expect(hero.querySelector('.hero-controls')).toBeNull();
    for (const label of ['Previous cuisine', 'Next cuisine', 'Pause slideshow', 'Play slideshow']) {
      expect(hero.querySelector(`[aria-label="${label}"]`)).toBeNull();
    }
  });

  it('does not rotate when only one active cuisine is available', fakeAsync(() => {
    const service = TestBed.inject(CuisineService);
    spyOn(service, 'getAll').and.returnValue(of([heroCuisines[0]]));
    component.loadCuisines();
    fixture.detectChanges();
    tick(12000);
    expect(component.heroSlide?.cuisine).toBe('Moroccan');
    expect(fixture.nativeElement.querySelector('.hero-controls')).toBeNull();
    fixture.destroy();
  }));

  it('keeps a single timer when restarted', fakeAsync(() => {
    restartHero();
    const slideshow = component as unknown as { startHeroSlideshow(): void };
    tick(3000);
    slideshow.startHeroSlideshow();
    tick(3000);
    expect(component.heroSlide?.cuisine).toBe('Moroccan');
    tick(3000);
    expect(component.heroSlide?.cuisine).toBe('Italian');
    fixture.destroy();
  }));

  it('sends difficulty filter as a string', () => {
    component.selectedDifficulty = 'Hard';
    component.loadRecipes();

    expect(recipeService.getPaged).toHaveBeenCalledWith(jasmine.objectContaining({ difficulty: 'Hard' }));
  });

  it('updates the existing difficulty filter from the segmented controls and clears it', fakeAsync(() => {
    const options = fixture.nativeElement.querySelectorAll('input[name="difficulty"]') as NodeListOf<HTMLInputElement>;
    const medium = options[2];
    medium.click();
    fixture.detectChanges();
    expect(component.selectedDifficulty).toBe('Medium');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: jasmine.objectContaining({ difficulty: 'Medium', page: 1 }) }));
    component.clearAllFilters();
    fixture.detectChanges();
    tick();
    expect(component.selectedDifficulty).toBe('');
    expect(options[0].checked).toBeTrue();
  }));

  it('renders one skeleton card per loading grid item', () => {
    component.isLoading = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.recipe-grid app-recipe-card-skeleton').length).toBe(component.skeletonCards.length);
    expect(fixture.nativeElement.querySelectorAll('.recipe-card-skeleton').length).toBe(component.skeletonCards.length);
  });

  it('switches between grid and list without reloading recipes', () => {
    const calls = recipeService.getPaged.calls.count();
    const buttons = fixture.nativeElement.querySelectorAll('.view-switch button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    fixture.detectChanges();
    expect(component.recipeView).toBe('list');
    expect(fixture.nativeElement.querySelector('.recipe-grid.recipe-list')).not.toBeNull();
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    buttons[0].click();
    fixture.detectChanges();
    expect(component.recipeView).toBe('grid');
    expect(recipeService.getPaged.calls.count()).toBe(calls);
  });

  it('uses the existing search state and query parameter from the sidebar', fakeAsync(() => {
    tick();
    const input = fixture.nativeElement.querySelector('.filter-search input') as HTMLInputElement;
    input.value = 'pasta';
    input.dispatchEvent(new Event('input'));
    tick(400);
    expect(component.searchTerm).toBe('pasta');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: jasmine.objectContaining({ search: 'pasta' }) }));
  }));

  it('sends each supported difficulty filter value unchanged', () => {
    (['Easy', 'Medium', 'Hard'] as const).forEach(difficulty => {
      component.selectedDifficulty = difficulty;
      component.loadRecipes();

      expect(recipeService.getPaged).toHaveBeenCalledWith(jasmine.objectContaining({ difficulty }));
    });
  });

  it('shows validation details returned by the API', () => {
    const toastr = TestBed.inject(ToastrService) as jasmine.SpyObj<ToastrService>;
    recipeService.getPaged.and.returnValue(throwError(() => ({
      error: {
        errors: {
          difficulty: ['Difficulty must be Easy, Medium, or Hard.']
        }
      }
    })));

    component.loadRecipes();

    expect(toastr.error).toHaveBeenCalledWith('Difficulty must be Easy, Medium, or Hard.');
  });

  it('does not render the old inline owner edit form', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain('Owner edit');
    expect(compiled.textContent).not.toContain('Edit recipe story');
  });

  it('navigates admin card edit to recipe details edit mode', () => {
    auth.canManageRecipes.and.returnValue(true);
    component.editRecipe(recipe);

    expect(router.navigate).toHaveBeenCalledWith(
      ['/recipes', 'recipe-1'],
      { queryParams: { edit: 'true' } }
    );
  });

  it('resets region when cuisine filter changes', () => {
    component.selectedCuisine = 'cuisine-1';
    component.selectedRegion = 'region-1';

    component.onCuisineFilterChange();

    expect(component.selectedRegion).toBe('');
  });

  it('hides recipe creation controls for authenticated normal users', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.hasStoredSession.and.returnValue(true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain('Create Recipe');
  });

  it('prevents owners from managing their recipes', () => {
    auth.getCurrentUserId.and.returnValue('user-1');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain('Edit');
    expect(component.canManageRecipe(recipe)).toBeFalse();
  });

  it('hides edit and delete controls from other normal users', () => {
    auth.getCurrentUserId.and.returnValue('other-user');
    auth.isAdmin.and.returnValue(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;

    expect(component.canManageRecipe(recipe)).toBeFalse();
    expect(compiled.textContent).not.toContain('Edit');
  });

  it('allows admins to manage any recipe', () => {
    auth.getCurrentUserId.and.returnValue('other-user');
    auth.canManageRecipes.and.returnValue(true);

    expect(component.canManageRecipe(recipe)).toBeTrue();
  });

  it('rolls back favorite toggle after API failure', () => {
    favoriteService.add.and.returnValue(throwError(() => new Error('failed')));

    component.toggleFavorite('recipe-1');

    expect(component.isFavorite('recipe-1')).toBeFalse();
  });
});
