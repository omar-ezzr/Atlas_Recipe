import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { AuthInterceptor } from './auth.interceptor';
import { ErrorInterceptor } from './error.interceptor';

function token(exp: number): string {
  return `header.${btoa(JSON.stringify({ exp }))}.signature`;
}

describe('protected actions with an expired session', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let router: jasmine.SpyObj<Router>;
  let toastr: jasmine.SpyObj<ToastrService>;

  beforeEach(() => {
    localStorage.clear();
    router = jasmine.createSpyObj('Router', ['navigate'], { url: '/recipes/123?tab=comments' });
    toastr = jasmine.createSpyObj('ToastrService', ['error']);
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting(),
      { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
      { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true },
      { provide: Router, useValue: router }, { provide: ToastrService, useValue: toastr }
    ] });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    localStorage.setItem('accessToken', token(1));
    localStorage.setItem('refreshToken', 'old-refresh');
  });

  afterEach(() => { http.verify(); localStorage.clear(); });

  it('refreshes once and retries concurrent mutations once with the new access token', () => {
    let completed = 0;
    client.post('/api/recipes/123/likes', {}).subscribe(() => completed++);
    client.post('/api/cuisines/456/follow', {}).subscribe(() => completed++);
    http.expectOne('/api/recipes/123/likes').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/cuisines/456/follow').flush({}, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne('/api/auth/refresh');
    const renewed = token(Math.floor(Date.now() / 1000) + 300);
    refresh.flush({ accessToken: renewed, refreshToken: 'new-refresh' });
    for (const url of ['/api/recipes/123/likes', '/api/cuisines/456/follow']) {
      const retry = http.expectOne(url);
      expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${renewed}`);
      retry.flush({});
    }
    expect(completed).toBe(2);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('clears an invalid session and redirects once with the internal return URL', () => {
    let failed = 0;
    client.post('/api/recipes/123/likes', {}).subscribe({ error: () => failed++ });
    client.post('/api/favorites/123', {}).subscribe({ error: () => failed++ });
    http.expectOne('/api/recipes/123/likes').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/favorites/123').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/auth/logout').flush({});
    expect(failed).toBe(2);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login'], { queryParams: { returnUrl: '/recipes/123?tab=comments' } });
    expect(toastr.error).toHaveBeenCalledOnceWith('Your session has expired. Please sign in again.');
  });

  it('does not treat a forbidden retry as a failed refresh', () => {
    client.post('/api/recipes/123/likes', {}).subscribe({ error: () => undefined });
    http.expectOne('/api/recipes/123/likes').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/auth/refresh').flush({ accessToken: token(Math.floor(Date.now() / 1000) + 300), refreshToken: 'new-refresh' });
    http.expectOne('/api/recipes/123/likes').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('refreshToken')).toBe('new-refresh');
  });
});
