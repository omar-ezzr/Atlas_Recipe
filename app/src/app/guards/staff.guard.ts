import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed = () => auth.isAdmin() || auth.isOperator();
  const token = auth.getAccessToken();

  if (token && !auth.isTokenExpired(token)) {
    return allowed() ? true : router.createUrlTree(['/forbidden']);
  }

  return auth.restoreSession().pipe(
    map(restored => !restored ? router.createUrlTree(['/login']) :
      allowed() ? true : router.createUrlTree(['/forbidden']))
  );
};
