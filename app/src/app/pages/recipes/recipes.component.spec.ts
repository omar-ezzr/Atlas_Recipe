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
import { LikeService } from '../../services/like.service';
import { DifficultyLevel, Recipe } from '../../models/recipe.model';

describe('RecipesComponent', () => {
  let component: RecipesComponent;
  let fixture: ComponentFixture<RecipesComponent>;
  let recipeService: jasmine.SpyObj<RecipeService>;
  let auth: jasmine.SpyObj<AuthService>;
  let favoriteService: jasmine.SpyObj<FavoriteService>;
  let router: Router;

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
    auth.canManageRecipes.and.returnValue(true);
    auth.getCurrentUserId.and.returnValue('user-1');

    await TestBed.configureTestingModule({
      imports: [RecipesComponent],
      providers: [
        provideRouter([]),
        { provide: RecipeService, useValue: recipeService },
        { provide: CategoryService, useValue: { getAll: () => of([]) } },
        { provide: CuisineService, useValue: { getAll: () => of([{ id: 'cuisine-1', name: 'Moroccan', slug: 'moroccan', countryCode: 'MA', isActive: true }]), getRegions: () => of([{ id: 'region-1', name: 'Souss-Massa', slug: 'souss-massa', cuisineId: 'cuisine-1', cuisineName: 'Moroccan', isActive: true }]) } },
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
    expect(component.selectedCuisine).toBe('');
  });

  it('rotates every three seconds in order without changing filters or requesting recipes', fakeAsync(() => {
    restartHero();
    component.selectedCuisine = 'cuisine-1';
    const recipeRequests = recipeService.getPaged.calls.count();
    expect(component.heroSlide.cuisine).toBe('Italian');
    const order = ['Japanese', 'Lebanese', 'Mexican', 'Moroccan', 'Turkish', 'French', 'Indian', 'International', 'Italian'];
    tick(2999);
    expect(component.heroSlide.cuisine).toBe('Italian');
    for (const cuisine of order) {
      tick(cuisine === 'Japanese' ? 1 : 3000);
      expect(component.heroSlide.cuisine).toBe(cuisine);
    }
    expect(component.selectedCuisine).toBe('cuisine-1');
    expect(recipeService.getPaged.calls.count()).toBe(recipeRequests);
    fixture.destroy();
  }));

  it('renders the headline, photo, description, badge and flag for each timed slide', fakeAsync(() => {
    restartHero();
    const hero = fixture.nativeElement.querySelector('.recipes-hero') as HTMLElement;
    const assertSlide = (cuisine: string, headline: string, photo: string, badge: string, flag: string) => {
      fixture.detectChanges();
      expect(component.heroSlide.cuisine).toBe(cuisine);
      expect(hero.querySelector('h1')?.textContent).toContain(headline);
      expect(hero.querySelector('.body-copy')?.textContent).toContain(component.heroSlide.description);
      expect((hero.querySelector('.hero-background.is-active') as HTMLElement).style.getPropertyValue('--hero-image')).toContain(photo);
      expect(hero.querySelector('.hero-badge strong')?.textContent).toContain(badge);
      expect(hero.querySelector('.hero-flag')?.getAttribute('src')).toBe('/assets/flag-' + flag + '.svg');
    };
    assertSlide('Italian', 'Recipes carry places with them.', 'hero-italian.jpg', 'A Taste of Italy', 'it');
    tick(3000);
    assertSlide('Japanese', 'Discover the harmony of Japanese cuisine.', 'hero-japanese.jpg', 'A Taste of Japan', 'jp');
    tick(3000);
    assertSlide('Lebanese', 'Discover the warmth of Lebanese cuisine.', 'hero-lebanese.jpg', 'A Taste of Lebanon', 'lb');
    tick(3000);
    assertSlide('Mexican', 'Discover the bold flavors of Mexico.', 'hero-mexican.jpg', 'A Taste of Mexico', 'mx');
    expect(hero.querySelector('.hero-pagination, .hero-arrow, .hero-dot')).toBeNull();
    fixture.destroy();
  }));

  it('continues while hovered and the search input is focused', fakeAsync(() => {
    restartHero();
    const hero = fixture.nativeElement.querySelector('.recipes-hero') as HTMLElement;
    const input = hero.querySelector('input') as HTMLInputElement;
    hero.dispatchEvent(new Event('mouseenter'));
    input.dispatchEvent(new Event('focus'));
    input.value = 'tomato';
    input.dispatchEvent(new Event('input'));
    tick(3000);
    expect(component.heroSlide.cuisine).toBe('Japanese');
    expect(component.searchTerm).toBe('tomato');
    expect(router.navigate).toHaveBeenCalled();
    fixture.destroy();
  }));

  it('continues if a slide image fails and stops its interval on destruction', fakeAsync(() => {
    restartHero();
    const slides = component.heroSlides as unknown as { image: string }[];
    const image = slides[4].image;
    slides[4].image = '/assets/missing-image.jpg';
    tick(3000);
    expect(component.heroSlide.cuisine).toBe('Japanese');
    tick(3000);
    expect(component.heroSlide.cuisine).toBe('Lebanese');
    slides[4].image = image;
    fixture.destroy();
    tick(6000);
    expect(component.heroSlide.cuisine).toBe('Lebanese');
  }));

  it('continues rotating when reduced motion is requested', fakeAsync(() => {
    fixture.destroy();
    const media = { matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList;
    spyOn(window, 'matchMedia').and.returnValue(media);
    fixture = TestBed.createComponent(RecipesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    tick(3000);
    expect(component.heroSlide.cuisine).toBe('Japanese');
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

  it('navigates owner card edit to recipe details edit mode', () => {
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

  it('shows recipe creation controls for authenticated normal users', () => {
    auth.isLoggedIn.and.returnValue(true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Create Recipe');
  });

  it('allows owners to manage their recipes', () => {
    auth.getCurrentUserId.and.returnValue('user-1');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Edit');
    expect(component.canManageRecipe(recipe)).toBeTrue();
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
    auth.isAdmin.and.returnValue(true);

    expect(component.canManageRecipe(recipe)).toBeTrue();
  });

  it('rolls back favorite toggle after API failure', () => {
    favoriteService.add.and.returnValue(throwError(() => new Error('failed')));

    component.toggleFavorite('recipe-1');

    expect(component.isFavorite('recipe-1')).toBeFalse();
  });
});
