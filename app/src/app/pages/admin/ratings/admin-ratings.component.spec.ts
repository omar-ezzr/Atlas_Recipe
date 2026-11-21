import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminRatingsComponent } from './admin-ratings.component';

describe('AdminRatingsComponent', () => {
  let fixture: ComponentFixture<AdminRatingsComponent>;
  let component: AdminRatingsComponent;
  let http: HttpTestingController;
  const item = { id: 'rating-1', recipeId: 'recipe-1', rating: 4, author: 'Cook', recipeTitle: 'Soup', cuisineName: 'Moroccan', countryCode: 'MA', createdAt: '2025-05-10T12:00:00Z' };
  const response = (items = [item], page = 1, total = 1, totalPages = 1) => ({ items, page, pageSize: 20, total, totalPages });
  const request = () => http.expectOne(req => req.url === '/api/admin/reviews');
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AdminRatingsComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminRatingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    request().flush(response());
    http.expectOne('/api/cuisines').flush([{ id: 'cuisine-1', name: 'Moroccan', countryCode: 'MA' }]);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  it('submits combined filters and preserves them while paging', () => {
    component.filters = { userSearch: 'Cook', rating: '4', dateFrom: '2025-05-01', dateTo: '2025-05-31', cuisineId: 'cuisine-1', countryCode: 'MA', pageSize: 10 };
    component.apply();
    const first = request();
    for (const [key, value] of Object.entries({ userSearch: 'Cook', rating: '4', dateFrom: '2025-05-01', dateTo: '2025-05-31', cuisineId: 'cuisine-1', countryCode: 'MA', page: '1', pageSize: '10' })) expect(first.request.params.get(key)).toBe(value);
    first.flush(response([item], 1, 21, 3));
    component.load(2);
    const next = request();
    expect(next.request.params.get('page')).toBe('2');
    expect(next.request.params.get('rating')).toBe('4');
    next.flush(response([item], 2, 21, 3));
  });

  it('renders rating without text and refreshes the filtered page after deletion', () => {
    expect(fixture.nativeElement.querySelector('[role=img]').getAttribute('aria-label')).toBe('4 out of 5 stars');
    component.filters.countryCode = 'MA'; component.apply(); request().flush(response());
    spyOn(window, 'confirm').and.returnValue(true);
    component.remove(item); component.remove(item);
    http.expectOne('/api/reviews/rating-1').flush(null);
    const reload = request();
    expect(reload.request.params.get('countryCode')).toBe('MA');
    reload.flush(response([], 1, 0, 0));
    expect(component.total).toBe(0);
  });
});
