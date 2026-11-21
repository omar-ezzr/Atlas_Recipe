import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminCommentsComponent } from './admin-comments.component';
import { routes } from '../../../app.routes';
import { authGuard } from '../../../guards/auth.guard';
import { adminGuard } from '../../../guards/admin.guard';

describe('AdminCommentsComponent', () => {
  let fixture: ComponentFixture<AdminCommentsComponent>;
  let component: AdminCommentsComponent;
  let http: HttpTestingController;
  const item = { id: 'comment-1', recipeId: 'recipe-1', content: 'Good soup', author: 'Cook', recipeTitle: 'Soup', cuisineName: 'Moroccan', countryCode: 'MA', createdAt: '2025-05-10T12:00:00Z' };
  const response = (items = [item], page = 1, total = 1, totalPages = 1) => ({ items, page, pageSize: 20, total, totalPages });
  const request = () => http.expectOne(req => req.url === '/api/admin/comments');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCommentsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminCommentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    request().flush(response());
    http.expectOne('/api/cuisines').flush([{ id: 'cuisine-1', name: 'Moroccan', countryCode: 'MA' }, { id: 'cuisine-2', name: 'Other', countryCode: 'MA' }, { id: 'cuisine-3', name: 'Italian', countryCode: 'IT' }]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('routes admin comments to this guarded component and renders all filter controls', async () => {
    const route = routes.find(candidate => candidate.path === 'admin/comments')!;
    expect(route.canActivate).toEqual([authGuard, adminGuard]);
    expect(await route.loadComponent!()).toBe(AdminCommentsComponent);
    const element = fixture.nativeElement as HTMLElement;
    for (const name of ['userSearch', 'commentSearch', 'dateFrom', 'dateTo', 'cuisineId', 'countryCode', 'pageSize']) {
      expect(element.querySelector(`.filters [name="${name}"]`)).withContext(name).not.toBeNull();
    }
    expect(element.querySelector('.comment-meta a')?.getAttribute('href')).toBe('/recipes/recipe-1');
  });

  it('submits server filters, resets the page and discards stale responses', () => {
    component.page = 2;
    component.filters = { search: ' good ', userSearch: 'Cook', commentSearch: 'tasty', recipe: 'Soup', dateFrom: '2025-05-01', dateTo: '2025-05-31', cuisineId: 'cuisine-1', countryCode: 'MA', sortBy: 'oldest', pageSize: 10 };
    component.apply();
    const first = request();
    expect(first.request.params.get('page')).toBe('1');
    expect(first.request.params.get('search')).toBe('good');
    expect(first.request.params.get('userSearch')).toBe('Cook');
    expect(first.request.params.get('commentSearch')).toBe('tasty');
    expect(first.request.params.get('recipe')).toBe('Soup');
    expect(first.request.params.get('dateFrom')).toBe('2025-05-01');
    expect(first.request.params.get('dateTo')).toBe('2025-05-31');
    expect(first.request.params.get('cuisineId')).toBe('cuisine-1');
    expect(first.request.params.get('countryCode')).toBe('MA');
    expect(first.request.params.get('sortBy')).toBe('oldest');
    expect(first.request.params.get('pageSize')).toBe('10');
    component.filters.search = 'new';
    component.apply();
    expect(first.cancelled).toBeTrue();
    const second = request();
    component.apply();
    http.expectNone(req => req.url === '/api/admin/comments');
    second.flush(response());
    expect(component.applied.search).toBe('new');
  });

  it('clears filters and retains applied filters during pagination', () => {
    component.filters.search = 'soup';
    component.filters.cuisineId = 'cuisine-1';
    component.filters.countryCode = 'MA';
    component.apply();
    request().flush(response([item], 1, 21, 2));
    component.load(2);
    const next = request();
    expect(next.request.params.get('page')).toBe('2');
    expect(next.request.params.get('search')).toBe('soup');
    expect(next.request.params.get('cuisineId')).toBe('cuisine-1');
    expect(next.request.params.get('countryCode')).toBe('MA');
    next.flush(response([item], 2, 21, 2));
    component.clear();
    const cleared = request();
    expect(cleared.request.params.get('page')).toBe('1');
    expect(cleared.request.params.has('search')).toBeFalse();
    expect(cleared.request.params.has('cuisineId')).toBeFalse();
    cleared.flush(response());
  });

  it('preserves comments on delete failure and moves back after deleting the last item', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    component.filters.countryCode = 'MA';
    component.apply();
    request().flush(response());
    component.page = 2;
    component.totalPages = 2;
    component.remove(item);
    component.remove(item);
    const deletion = http.expectOne('/api/comments/comment-1');
    expect(component.deleting).toBe(item.id);
    deletion.flush({}, { status: 500, statusText: 'Error' });
    expect(component.items.length).toBe(1);
    expect(component.actionError).toContain('Unable to delete');
    component.remove(item);
    http.expectOne('/api/comments/comment-1').flush(null);
    const refresh = request();
    expect(refresh.request.params.get('page')).toBe('2');
    expect(refresh.request.params.get('countryCode')).toBe('MA');
    refresh.flush(response([], 2, 20, 1));
    const previous = request();
    expect(previous.request.params.get('page')).toBe('1');
    previous.flush(response([item], 1, 20, 1));
    expect(component.page).toBe(1);
  });

  it('validates dates and offers a retry when loading fails', () => {
    component.filters.dateFrom = '2025-06-01';
    component.filters.dateTo = '2025-05-01';
    component.apply();
    expect(component.filterError).toContain('start date');
    http.expectNone(req => req.url === '/api/admin/comments');
    component.load(1);
    request().flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load comments.');
    (fixture.nativeElement.querySelector('.notice button') as HTMLButtonElement).click();
    request().flush(response());
    expect(component.loadError).toBeFalse();
  });

  it('derives distinct country options and offers clearing when filters return no results', () => {
    expect(component.countries).toEqual(['IT', 'MA']);
    component.filters.commentSearch = 'no match';
    component.apply();
    request().flush(response([], 1, 0, 0));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No comments match your filters.');
    expect(fixture.nativeElement.querySelector('.empty button').textContent).toContain('Clear filters');
  });
});
