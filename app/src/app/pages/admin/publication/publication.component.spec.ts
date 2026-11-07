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
    TestBed.configureTestingModule({ imports: [PublicationComponent], providers: [provideRouter([]), { provide: RecipeService, useValue: service }] });
    const fixture = TestBed.createComponent(PublicationComponent); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Soup');
    fixture.componentInstance.change(fixture.componentInstance.recipes[0]);
    expect(service.publish).toHaveBeenCalledWith('1');
    service.publish.and.returnValue(throwError(() => ({ error: { message: 'Duplicate recipe' } })));
    fixture.componentInstance.change(fixture.componentInstance.recipes[0]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Duplicate recipe');
  });
});
