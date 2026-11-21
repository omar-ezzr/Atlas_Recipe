import { AuthService } from '../../services/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { DifficultyLevel } from '../../models/recipe.model';
import { RecipeService } from '../../services/recipe.service';
import { MyRecipesComponent } from './my-recipes.component';

describe('MyRecipesComponent', () => {
  let component: MyRecipesComponent;
  let fixture: ComponentFixture<MyRecipesComponent>;
  let recipeService: jasmine.SpyObj<RecipeService>;
  let router: Router;

  beforeEach(async () => {
    recipeService = jasmine.createSpyObj<RecipeService>('RecipeService', ['getMine', 'delete']);
    recipeService.getMine.and.returnValue(of({
      items: [{
        id: 'recipe-1',
        title: 'Soup',
        description: 'Warm',
        preparationTimeMinutes: 20,
        categoryId: 'cat-1',
        category: 'Dinner',
        cuisineId: 'cuisine-1',
        cuisineName: 'Moroccan',
        cuisineSlug: 'moroccan',
        difficulty: DifficultyLevel.Easy,
        author: { id: 'user-1', displayName: 'User' },
        isTraditional: false,
        ingredients: [],
        steps: []
      }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1
    }));

    await TestBed.configureTestingModule({
      imports: [MyRecipesComponent],
      providers: [
        { provide: AuthService, useValue: { isAdmin: () => true } },
        provideRouter([{ path: 'admin/my-recipes', component: MyRecipesComponent }]),
        { provide: RecipeService, useValue: recipeService },
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(MyRecipesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads current user recipes', () => {
    expect(recipeService.getMine).toHaveBeenCalledWith({ page: 1, pageSize: 10 });
    expect(component.recipes.length).toBe(1);
  });

  it('shows the active admin navigation and create link', async () => {
    await router.navigateByUrl('/admin/my-recipes');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-admin-nav a[routerLink="/admin/my-recipes"]')?.classList.contains('active')).toBeTrue();
    expect(element.querySelector('.library-header a')?.getAttribute('href')).toBe('/admin/create-recipe');
  });

  it('links the empty state to create recipe', () => {
    component.recipes = [];
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-empty-state a')?.getAttribute('href')).toBe('/admin/create-recipe');
  });

  it('requests the selected page rather than loading the whole collection', () => {
    component.totalPages = 2;
    component.goToPage(2);
    expect(recipeService.getMine).toHaveBeenCalledWith({ page: 2, pageSize: 10 });
  });

  it('removes a recipe after the delete request succeeds', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    recipeService.delete.and.returnValue(of({}));
    component.deleteRecipe(component.recipes[0]);
    expect(recipeService.delete).toHaveBeenCalledWith('recipe-1');
    expect(component.recipes.length).toBe(0);
    expect(component.totalItems).toBe(0);
  });

  it('navigates edit to recipe details edit mode', () => {
    component.editRecipe(component.recipes[0]);

    expect(router.navigate).toHaveBeenCalledWith(
      ['/recipes', 'recipe-1'],
      { queryParams: { edit: 'true' } }
    );
  });
});
