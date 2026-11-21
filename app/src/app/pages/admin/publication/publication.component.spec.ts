import { AuthService } from '../../../services/auth.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PublicationComponent } from './publication.component';
import { RecipeService } from '../../../services/recipe.service';

describe('PublicationComponent', () => {
  it('lists drafts and publishes them, showing errors', async () => {
    const service = jasmine.createSpyObj<RecipeService>('RecipeService', ['getAdminRecipes', 'publish', 'unpublish']);
    service.getAdminRecipes.and.returnValue(of({ items: [{ id: '1', title: 'Soup' } as any], page: 1, pageSize: 10, total: 1, totalPages: 1 }));
    service.publish.and.returnValue(of(void 0));
    TestBed.configureTestingModule({ imports: [PublicationComponent], providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: () => true } }, { provide: RecipeService, useValue: service }] });
    const fixture = TestBed.createComponent(PublicationComponent); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Soup');
    fixture.componentInstance.change(fixture.componentInstance.recipes[0]);
    expect(service.publish).toHaveBeenCalledWith('1', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Soup was published.');
    service.publish.and.returnValue(throwError(() => ({ error: { message: 'Duplicate recipe' } })));
    fixture.componentInstance.change(fixture.componentInstance.recipes[0]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Duplicate recipe');
  });

  it('asks before unpublishing and keeps pagination usable', async () => {
    const service = jasmine.createSpyObj<RecipeService>('RecipeService', ['getAdminRecipes', 'publish', 'unpublish']);
    const item = { id: '2', title: 'Tagine', cuisineName: 'Moroccan' } as any;
    service.getAdminRecipes.and.returnValue(of({ items: [item], page: 1, pageSize: 10, total: 11, totalPages: 2 }));
    service.unpublish.and.returnValue(of(void 0));
    TestBed.configureTestingModule({ imports: [PublicationComponent], providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: () => true } }, { provide: RecipeService, useValue: service }] });
    const fixture = TestBed.createComponent(PublicationComponent); fixture.detectChanges(); await fixture.whenStable();
    const component = fixture.componentInstance;
    component.status = 'Published'; component.filterChanged(); fixture.detectChanges();
    component.change(item); fixture.detectChanges();
    expect(service.unpublish).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('no longer appear to readers');
    component.change(item); fixture.detectChanges();
    expect(service.unpublish).toHaveBeenCalledWith('2', true);
    expect(fixture.nativeElement.textContent).toContain('Tagine was moved to drafts.');
    expect(fixture.nativeElement.querySelector('[aria-label="Recipe pagination"]')).not.toBeNull();
  });

  it('explains an empty draft list', () => {
    const service = jasmine.createSpyObj<RecipeService>('RecipeService', ['getAdminRecipes']);
    service.getAdminRecipes.and.returnValue(of({ items: [], page: 1, pageSize: 10, total: 0, totalPages: 0 }));
    TestBed.configureTestingModule({ imports: [PublicationComponent], providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: () => true } }, { provide: RecipeService, useValue: service }] });
    const fixture = TestBed.createComponent(PublicationComponent); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No drafts yet');
    expect(fixture.nativeElement.querySelector('a[routerLink="/admin/ai/recipes"]')).not.toBeNull();
  });

  it('hides stale results on failure and retries the selected status', () => {
    const service = jasmine.createSpyObj<RecipeService>('RecipeService', ['getAdminRecipes']);
    service.getAdminRecipes.and.returnValues(
      of({ items: [{ id: '1', title: 'Old draft' } as any], page: 1, pageSize: 10, total: 1, totalPages: 1 }),
      throwError(() => ({ status: 500, error: { message: 'technical details' } })),
      of({ items: [], page: 1, pageSize: 10, total: 0, totalPages: 0 })
    );
    TestBed.configureTestingModule({ imports: [PublicationComponent], providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: () => true } }, { provide: RecipeService, useValue: service }] });
    const fixture = TestBed.createComponent(PublicationComponent); fixture.detectChanges();
    fixture.componentInstance.status = 'Published';
    fixture.componentInstance.filterChanged(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load recipes');
    expect(fixture.nativeElement.textContent).not.toContain('Old draft');
    expect(fixture.nativeElement.textContent).not.toContain('technical details');
    expect(fixture.nativeElement.textContent).not.toContain('No published recipes');
    (fixture.nativeElement.querySelector('.notice-error button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(service.getAdminRecipes).toHaveBeenCalledWith('Published', 1);
    expect(fixture.nativeElement.textContent).toContain('No published recipes');
  });

});
