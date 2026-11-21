import { CommonModule } from '@angular/common';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_BASE_URL } from '../../../app-api.config';
import { HANDLE_ERROR_LOCALLY } from '../../../interceptors/error.interceptor';
import { Cuisine } from '../../../models/cuisine.model';
import { PagedResult } from '../../../models/paged-result.model';
import { CuisineService } from '../../../services/cuisine.service';
import { AdminNavComponent } from '../admin-nav.component';

interface RatingItem { id: string; recipeId: string; rating: number; author: string; recipeTitle: string; cuisineName: string; countryCode: string; createdAt: string; }
interface RatingFilters { userSearch: string; rating: string; dateFrom: string; dateTo: string; cuisineId: string; countryCode: string; pageSize: number; }
const defaults = (): RatingFilters => ({ userSearch: '', rating: '', dateFrom: '', dateTo: '', cuisineId: '', countryCode: '', pageSize: 20 });

@Component({
  imports: [CommonModule, FormsModule, RouterLink, AdminNavComponent],
  templateUrl: './admin-ratings.component.html',
  styleUrl: '../comments/admin-comments.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminRatingsComponent implements OnInit, OnDestroy {
  readonly stars = [1, 2, 3, 4, 5];
  filters = defaults();
  applied = defaults();
  items: RatingItem[] = [];
  cuisines: Cuisine[] = [];
  countries: string[] = [];
  page = 1;
  total = 0;
  totalPages = 0;
  loading = false;
  deleting = '';
  loadError = false;
  actionError = '';
  filterError = '';
  cuisinesLoading = false;
  cuisinesError = false;
  private request?: Subscription;
  private requestKey = '';
  private readonly destroyRef = inject(DestroyRef);

  constructor(private http: HttpClient, private cuisineService: CuisineService) {}
  ngOnInit(): void { this.load(1); this.loadCuisines(); }
  ngOnDestroy(): void { this.request?.unsubscribe(); }

  loadCuisines(): void {
    if (this.cuisinesLoading) return;
    this.cuisinesLoading = true;
    this.cuisinesError = false;
    this.cuisineService.getAll(new HttpContext().set(HANDLE_ERROR_LOCALLY, true)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cuisines => { this.cuisines = cuisines; this.countries = [...new Set(cuisines.map(c => c.countryCode?.trim().toUpperCase()).filter(Boolean))].sort(); this.cuisinesLoading = false; },
      error: () => { this.cuisinesLoading = false; this.cuisinesError = true; }
    });
  }
  get hasFilters(): boolean { return !!(this.applied.userSearch || this.applied.rating || this.applied.dateFrom || this.applied.dateTo || this.applied.cuisineId || this.applied.countryCode); }
  get firstItem(): number { return this.total ? (this.page - 1) * this.applied.pageSize + 1 : 0; }
  get lastItem(): number { return Math.min(this.firstItem + this.items.length - 1, this.total); }
  apply(): void {
    if (this.deleting) return;
    if (this.filters.dateFrom && this.filters.dateTo && this.filters.dateFrom > this.filters.dateTo) { this.filterError = 'The start date must be on or before the end date.'; return; }
    this.filterError = '';
    this.applied = { ...this.filters, userSearch: this.filters.userSearch.trim(), pageSize: Number(this.filters.pageSize) };
    this.load(1);
  }
  clear(): void { if (this.deleting) return; this.filters = defaults(); this.apply(); }
  load(page: number): void {
    let params = new HttpParams().set('page', page).set('pageSize', this.applied.pageSize);
    for (const key of ['userSearch', 'rating', 'dateFrom', 'dateTo', 'cuisineId', 'countryCode'] as const) if (this.applied[key]) params = params.set(key, this.applied[key]);
    const key = params.toString();
    if (this.loading && this.requestKey === key) return;
    this.request?.unsubscribe();
    this.requestKey = key;
    this.page = page;
    this.loading = true;
    this.loadError = false;
    this.actionError = '';
    this.request = this.http.get<PagedResult<RatingItem>>(`${API_BASE_URL}/admin/reviews`, { params, context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true) }).subscribe({
      next: result => {
        if (page > Math.max(1, result.totalPages)) { this.load(Math.max(1, result.totalPages)); return; }
        this.items = result.items; this.page = result.page; this.total = result.total; this.totalPages = result.totalPages; this.loading = false;
      },
      error: () => { this.loadError = true; this.loading = false; }
    });
  }
  remove(item: RatingItem): void {
    if (this.deleting || this.loading || !confirm('Delete this rating? This cannot be undone.')) return;
    this.deleting = item.id;
    this.actionError = '';
    this.http.delete<void>(`${API_BASE_URL}/reviews/${item.id}`, { context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.deleting = ''; this.load(this.page); },
      error: () => { this.deleting = ''; this.actionError = 'Unable to delete this rating. Please try again.'; }
    });
  }
}
