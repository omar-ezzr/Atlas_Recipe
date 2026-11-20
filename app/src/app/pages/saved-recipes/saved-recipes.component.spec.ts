import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { FavoriteRecipe, FavoriteService } from '../../services/favorite.service';
import { SavedRecipesComponent } from './saved-recipes.component';

describe('SavedRecipesComponent', () => {
  let fixture: ComponentFixture<SavedRecipesComponent>;
  let service: jasmine.SpyObj<FavoriteService>;
  const favorite: FavoriteRecipe = {
    id: 'favorite-1', recipeId: 'recipe-1', recipeTitle: 'Lentil soup',
    recipeImageUrl: '/images/soup.jpg', createdAt: '2026-01-15T12:00:00Z'
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj<FavoriteService>('FavoriteService', ['getMine', 'remove']);
    service.getMine.and.returnValue(of([favorite]));
    await TestBed.configureTestingModule({
      imports: [SavedRecipesComponent],
      providers: [provideRouter([]), { provide: FavoriteService, useValue: service }]
    }).compileComponents();
    fixture = TestBed.createComponent(SavedRecipesComponent);
  });

  it('shows skeletons while loading, then renders recipe cards and count', () => {
    const response = new Subject<FavoriteRecipe[]>();
    service.getMine.and.returnValue(response);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-recipe-card-skeleton').length).toBe(4);
    response.next([favorite]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.saved-card h2')?.textContent).toContain('Lentil soup');
    expect(element.querySelector('.saved-date')?.textContent).toContain('Jan 15, 2026');
    expect(element.querySelector('.saved-count')?.textContent).toContain('1 saved recipe');
    expect(element.querySelector('.saved-image-link')?.getAttribute('href')).toBe('/recipes/recipe-1');
    expect(element.querySelector('.saved-card h2 a')?.getAttribute('href')).toBe('/recipes/recipe-1');
    expect(element.querySelector('.saved-view')?.getAttribute('href')).toBe('/recipes/recipe-1');
    expect(element.querySelector('.saved-view')?.getAttribute('aria-label')).toBe('View recipe');
    expect(element.querySelector('.saved-remove')?.getAttribute('aria-label')).toBe('Remove from saved');
    expect(element.querySelector('.saved-card img')?.getAttribute('src')).toBe('/images/soup.jpg');
  });

  it('disables removal, prevents duplicate requests, and removes only on success', () => {
    const response = new Subject<void>();
    service.remove.and.returnValue(response);
    service.getMine.and.returnValue(of([favorite, { ...favorite, id: 'favorite-2', recipeId: 'recipe-2' }]));
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.saved-actions button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    fixture.componentInstance.removeFavorite(favorite);
    expect(service.remove).toHaveBeenCalledOnceWith('recipe-1');
    expect(fixture.nativeElement.querySelector('.saved-card')).not.toBeNull();
    response.next();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.saved-card').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.saved-count').textContent).toContain('1 saved recipe');
  });

  it('shows the empty state after the last recipe is removed', () => {
    service.remove.and.returnValue(of(void 0));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.saved-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No saved recipes yet');
  });

  it('keeps the card and allows retry after a removal failure', () => {
    service.remove.and.returnValue(throwError(() => new Error('failed')));
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.saved-actions button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.saved-card')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('try again');
    expect(button.disabled).toBeFalse();
    expect(fixture.nativeElement.querySelector('.saved-count').textContent).toContain('1 saved recipe');
  });

  it('retries a failed collection request', () => {
    service.getMine.and.returnValues(throwError(() => new Error('failed')), of([favorite]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("couldn't load");
    (fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.getMine).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('.saved-card')).not.toBeNull();
  });

  it('uses the placeholder for missing or failed images without a fallback loop', () => {
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.saved-card img') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe('/assets/recipe-placeholder.webp');
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe('/assets/recipe-placeholder.webp');
    expect(fixture.componentInstance.imageUrl({ ...favorite, recipeImageUrl: null })).toBe('/assets/recipe-placeholder.webp');
  });
});
