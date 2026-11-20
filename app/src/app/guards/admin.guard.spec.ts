import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { adminGuard } from './admin.guard';
import { routes } from '../app.routes';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('adminGuard', () => {
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'getAccessToken',
      'isTokenExpired',
      'isAdmin',
      'restoreSession'
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ]
    });
  });

  for (const path of ['admin/create-recipe', 'admin/my-recipes', 'admin/ai/recipes', 'admin/publication']) {
    it(`protects the ${path} route with authentication and admin guards`, () => {
      const route = routes.find(candidate => candidate.path === path);
      expect(route?.canActivate).toEqual([authGuard, adminGuard]);
    });
  }

  it('redirects the old create URL to the guarded admin route', () => {
    const route = routes.find(candidate => candidate.path === 'create-recipe');
    expect(route?.redirectTo).toBe('admin/create-recipe');
    expect(route?.pathMatch).toBe('full');
  });

  it('redirects the old My Recipes URL to the guarded admin route', () => {
    const route = routes.find(candidate => candidate.path === 'my-recipes');
    expect(route?.redirectTo).toBe('admin/my-recipes');
    expect(route?.pathMatch).toBe('full');
  });

  it('allows valid admins', () => {
    auth.getAccessToken.and.returnValue('token');
    auth.isTokenExpired.and.returnValue(false);
    auth.isAdmin.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result).toBeTrue();
  });

  it('redirects authenticated non-admins to forbidden', () => {
    auth.getAccessToken.and.returnValue('token');
    auth.isTokenExpired.and.returnValue(false);
    auth.isAdmin.and.returnValue(false);
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));

    expect(result).toEqual(router.createUrlTree(['/forbidden']));
  });

  it('redirects unauthenticated users to login after failed restore', (done) => {
    auth.getAccessToken.and.returnValue(null);
    auth.restoreSession.and.returnValue(of(false));
    const router = TestBed.inject(Router);

    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any)) as any;

    result.subscribe((value: unknown) => {
      expect(value).toEqual(router.createUrlTree(['/login']));
      done();
    });
  });
});
