import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { staffGuard } from './staff.guard';
import { adminGuard } from './admin.guard';
import { authGuard } from './auth.guard';
import { routes } from '../app.routes';
import { AuthService } from '../services/auth.service';

describe('staffGuard', () => {
  let auth: jasmine.SpyObj<AuthService>;
  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['getAccessToken', 'isTokenExpired', 'isAdmin', 'isOperator', 'restoreSession']);
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
  });

  for (const path of ['admin/ai/recipes', 'admin/comments', 'admin/reviews']) {
    it(`protects ${path} with the staff guard`, () => {
      expect(routes.find(route => route.path === path)?.canActivate).toEqual([authGuard, staffGuard]);
    });
  }
  it('leaves other admin routes admin-only', () => {
    for (const route of routes.filter(route => route.path?.startsWith('admin/') && !['admin/ai/recipes', 'admin/comments', 'admin/reviews'].includes(route.path))) {
      expect(route.canActivate).toContain(adminGuard);
    }
  });
  for (const role of ['admin', 'operator']) {
    it(`allows a valid ${role}`, () => {
      auth.getAccessToken.and.returnValue('token');
      auth.isTokenExpired.and.returnValue(false);
      auth.isAdmin.and.returnValue(role === 'admin');
      auth.isOperator.and.returnValue(role === 'operator');
      expect(TestBed.runInInjectionContext(() => staffGuard({} as any, {} as any))).toBeTrue();
    });
  }
  it('rejects ordinary users', () => {
    auth.getAccessToken.and.returnValue('token');
    auth.isTokenExpired.and.returnValue(false);
    expect(TestBed.runInInjectionContext(() => staffGuard({} as any, {} as any))).toEqual(TestBed.inject(Router).createUrlTree(['/forbidden']));
  });
  it('checks the refreshed role after restoring an expired session', done => {
    auth.getAccessToken.and.returnValue('expired');
    auth.isTokenExpired.and.returnValue(true);
    auth.restoreSession.and.returnValue(of(true));
    auth.isOperator.and.returnValue(true);
    (TestBed.runInInjectionContext(() => staffGuard({} as any, {} as any)) as any).subscribe((result: unknown) => { expect(result).toBeTrue(); done(); });
  });
  it('redirects to login if restoration fails', done => {
    auth.getAccessToken.and.returnValue(null);
    auth.restoreSession.and.returnValue(of(false));
    (TestBed.runInInjectionContext(() => staffGuard({} as any, {} as any)) as any).subscribe((result: unknown) => { expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/login'])); done(); });
  });
});
