import { CommonModule } from '@angular/common';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_BASE_URL } from '../../../app-api.config';
import { HANDLE_ERROR_LOCALLY } from '../../../interceptors/error.interceptor';
import { PagedResult } from '../../../models/paged-result.model';
import { Cuisine } from '../../../models/cuisine.model';
import { CuisineService } from '../../../services/cuisine.service';
import { AdminNavComponent } from '../admin-nav.component';

interface CommentItem { id: string; recipeId: string; content: string; author: string; recipeTitle: string; cuisineName: string; countryCode: string; createdAt: string; }
interface CommentFilters { search: string; userSearch: string; commentSearch: string; recipe: string; dateFrom: string; dateTo: string; cuisineId: string; countryCode: string; sortBy: 'newest' | 'oldest'; pageSize: number; }
const defaultFilters = (): CommentFilters => ({ search: '', userSearch: '', commentSearch: '', recipe: '', dateFrom: '', dateTo: '', cuisineId: '', countryCode: '', sortBy: 'newest', pageSize: 20 });

@Component({
  imports: [CommonModule, FormsModule, RouterLink, AdminNavComponent],
  templateUrl: './admin-comments.component.html',
  styleUrl: './admin-comments.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AdminCommentsComponent implements OnInit, OnDestroy {
  filters = defaultFilters();
  applied = defaultFilters();
  items: CommentItem[] = [];
  page = 1;
  total = 0;
  totalPages = 0;
  loading = false;
  deleting = '';
  loadError = false;
  actionError = '';
  filterError = '';
  cuisines: Cuisine[] = [];
  countries: string[] = [];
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
      next: cuisines => {
        this.cuisines = cuisines;
        this.countries = [...new Set(cuisines.map(cuisine => cuisine.countryCode?.trim().toUpperCase()).filter(Boolean))].sort();
        this.cuisinesLoading = false;
      },
      error: () => { this.cuisinesLoading = false; this.cuisinesError = true; }
    });
  }

  get hasFilters(): boolean {
    return !!(this.applied.search || this.applied.userSearch || this.applied.commentSearch || this.applied.recipe || this.applied.dateFrom || this.applied.dateTo || this.applied.cuisineId || this.applied.countryCode);
  }
  get firstItem(): number { return this.total ? (this.page - 1) * this.applied.pageSize + 1 : 0; }
  get lastItem(): number { return Math.min(this.firstItem + this.items.length - 1, this.total); }

  apply(): void {
    if (this.deleting) return;
    if (this.filters.dateFrom && this.filters.dateTo && this.filters.dateFrom > this.filters.dateTo) {
      this.filterError = 'The start date must be on or before the end date.';
      return;
    }
    this.filterError = '';
    this.applied = { ...this.filters, search: this.filters.search.trim(), userSearch: this.filters.userSearch.trim(), commentSearch: this.filters.commentSearch.trim(), recipe: this.filters.recipe.trim(), pageSize: Number(this.filters.pageSize) };
    this.load(1);
  }

  clear(): void {
    if (this.deleting) return;
    this.filters = defaultFilters();
    this.apply();
  }

  load(page: number): void {
    let params = new HttpParams().set('page', page).set('pageSize', this.applied.pageSize).set('sortBy', this.applied.sortBy);
    for (const key of ['search', 'userSearch', 'commentSearch', 'recipe', 'dateFrom', 'dateTo', 'cuisineId', 'countryCode'] as const) {
      if (this.applied[key]) params = params.set(key, this.applied[key]);
    }
    const key = params.toString();
    if (this.loading && this.requestKey === key) return;
    this.request?.unsubscribe();
    this.requestKey = key;
    this.page = page;
    this.loading = true;
    this.loadError = false;
    this.actionError = '';
    this.request = this.http.get<PagedResult<CommentItem>>(`${API_BASE_URL}/admin/comments`, {
      params, context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true)
    }).subscribe({
      next: result => {
        if (page > Math.max(1, result.totalPages)) {
          this.load(Math.max(1, result.totalPages));
          return;
        }
        this.items = result.items;
        this.page = result.page;
        this.total = result.total;
        this.totalPages = result.totalPages;
        this.loading = false;
      },
      error: () => { this.loadError = true; this.loading = false; }
    });
  }

  remove(item: CommentItem): void {
    if (this.deleting || this.loading || !confirm('Delete this comment? This cannot be undone.')) return;
    this.deleting = item.id;
    this.actionError = '';
    this.http.delete<void>(`${API_BASE_URL}/comments/${item.id}`, {
      context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.deleting = ''; this.load(this.page); },
      error: () => { this.deleting = ''; this.actionError = 'Unable to delete this comment. Please try again.'; }
    });
  }
}
