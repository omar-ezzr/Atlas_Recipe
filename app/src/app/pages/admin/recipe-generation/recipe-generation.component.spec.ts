import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { RecipeGenerationComponent } from './recipe-generation.component';
import { AiRecipeService, GeneratedRecipe } from '../../../services/ai-recipe.service';
import { CuisineService } from '../../../services/cuisine.service';
import { CategoryService } from '../../../services/category.service';
import { RecipeService } from '../../../services/recipe.service';
import { DifficultyLevel } from '../../../models/recipe.model';
import { AuthService } from '../../../services/auth.service';

describe('RecipeGenerationComponent', () => {
  let fixture: ComponentFixture<RecipeGenerationComponent>;
  let ai: jasmine.SpyObj<AiRecipeService>;
  const result: GeneratedRecipe = { title: 'Harira', description: 'A soup', cuisineId: 'c1', preparationTimeMinutes: 45, difficulty: DifficultyLevel.Easy, ingredients: [{ name: 'Lentils', quantity: '1 cup' }], steps: [{ stepNumber: 1, instruction: 'Simmer' }], isTraditional: true };

  beforeEach(async () => {
    ai = jasmine.createSpyObj<AiRecipeService>('AiRecipeService', ['generate']);
    await TestBed.configureTestingModule({ imports: [RecipeGenerationComponent], providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { isAdmin: () => false, isOperator: () => false, getAssignedCuisineId: () => null } },
      { provide: AiRecipeService, useValue: ai },
      { provide: CuisineService, useValue: { getAll: () => of([{ id: 'c1', name: 'Moroccan', slug: 'moroccan', countryCode: 'MA', isActive: true }]), getRegions: () => of([]) } },
      { provide: CategoryService, useValue: { getAll: () => of([]) } },
      { provide: RecipeService, useValue: { saveDraft: () => of({ id: 'draft1' }) } }
    ] }).compileComponents();
    fixture = TestBed.createComponent(RecipeGenerationComponent);
    fixture.detectChanges();
  });

  it('sends selected cuisine and displays a generated preview while handling loading', async () => {
    const pending = new Subject<GeneratedRecipe>();
    ai.generate.and.returnValue(pending);
    const component = fixture.componentInstance;
    component.cuisineId = 'c1'; component.topic = 'Soup'; component.preferences = 'Vegetarian';
    component.generate();
    expect(ai.generate).toHaveBeenCalledWith({ cuisineId: 'c1', topic: 'Soup', preferences: 'Vegetarian' });
    expect(component.generating).toBeTrue();
    component.generate();
    expect(ai.generate).toHaveBeenCalledTimes(1);
    pending.next(result); pending.complete(); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(component.generating).toBeFalse();
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Harira');
    expect((fixture.nativeElement.querySelector('[aria-label="Ingredient 1 name"]') as HTMLInputElement).value).toBe('Lentils');
    expect((fixture.nativeElement.querySelector('[aria-label="Step 1 instruction"]') as HTMLTextAreaElement).value).toBe('Simmer');
    expect(text).toContain('not been saved');
  });

  it('handles provider errors and permits another attempt', () => {
    ai.generate.and.returnValue(throwError(() => ({ error: { message: 'Provider unavailable' } })));
    fixture.componentInstance.cuisineId = 'c1'; fixture.componentInstance.generate(); fixture.detectChanges();
    expect(fixture.componentInstance.generating).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Provider unavailable');
  });

  it('saves the reviewed result as a draft', () => {
    ai.generate.and.returnValue(of({ ...result }));
    const component = fixture.componentInstance;
    component.cuisineId = 'c1'; component.generate(); component.categoryId = 'cat1';
    component.result!.title = 'Reviewed soup';
    const service = TestBed.inject(RecipeService);
    spyOn(service, 'saveDraft').and.returnValue(of({ id: 'draft1' } as any));
    component.saveDraft();
    expect(service.saveDraft).toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Reviewed soup', categoryId: 'cat1' }));
    expect(component.savedId).toBe('draft1');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('awaiting Admin review');
    expect(fixture.nativeElement.querySelector('.success-message a')).toBeNull();
  });

  it('shows duplicate errors', () => {
    const component = fixture.componentInstance; component.result = { ...result }; component.categoryId = 'cat1';
    spyOn(TestBed.inject(RecipeService), 'saveDraft').and.returnValue(throwError(() => ({ error: { message: 'Duplicate recipe' } })));
    component.saveDraft(); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Duplicate recipe');
  });

  it('preselects and locks the assigned cuisine for operators', () => {
    const auth = TestBed.inject(AuthService);
    spyOn(auth, 'isOperator').and.returnValue(true);
    spyOn(auth, 'getAssignedCuisineId').and.returnValue('c1');
    fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    expect(fixture.componentInstance.cuisineId).toBe('c1');
    expect((fixture.nativeElement.querySelector('select[name="cuisine"]') as HTMLSelectElement).disabled).toBeTrue();
  });

  it('requires a cuisine', () => {
    fixture.componentInstance.generate();
    expect(ai.generate).not.toHaveBeenCalled();
  });
});
