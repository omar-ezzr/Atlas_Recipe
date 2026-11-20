import {
  HttpErrorResponse,
  HttpContextToken,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from '@angular/common/http';

import { Injectable } from '@angular/core';

import { Router } from '@angular/router';

import { Observable, throwError } from 'rxjs';

import { catchError, switchMap } from 'rxjs/operators';

import { ToastrService } from '@openng/ngx-toastr';

import { safeReturnUrl } from '../core/utils/return-url.util';
import { AuthService } from '../services/auth.service';

export const HANDLE_ERROR_LOCALLY = new HttpContextToken<boolean>(() => false);

@Injectable()

export class ErrorInterceptor implements HttpInterceptor {
  private logoutInProgress = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private toastr: ToastrService
  ) {}


  intercept(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {

    if (this.auth.isLoggedIn()) this.logoutInProgress = false;

    return next.handle(req).pipe(

      catchError((error: HttpErrorResponse) => {

        if (error.status === 401 && !this.isAuthEndpoint(req) && (this.auth.getAccessToken() || this.auth.getRefreshToken())) {
          return this.auth.refreshSession().pipe(
            catchError((refreshError) => {
              this.forceLogout();
              return throwError(() => refreshError);
            }),
            switchMap((tokens) => {
              const clonedRequest = req.clone({
                setHeaders: {
                  Authorization: `Bearer ${tokens.accessToken}`
                }
              });

              return next.handle(clonedRequest);
            })
          );
        }


        if (error.status === 403 && !req.context.get(HANDLE_ERROR_LOCALLY)) {

          this.toastr.error(
            'You do not have permission to perform this action.'
          );
        }


        if (error.status === 500 && !req.context.get(HANDLE_ERROR_LOCALLY)) {

          this.toastr.error(
            'Server error occurred'
          );
        }


        if (error.status === 0 && !req.context.get(HANDLE_ERROR_LOCALLY)) {

          this.toastr.error(
            'Network error'
          );
        }

        return throwError(() => error);
      })
    );
  }


  private forceLogout() {
    if (this.logoutInProgress) {
      return;
    }

    this.logoutInProgress = true;

    this.auth.logout();

    this.toastr.error(
      'Your session has expired. Please sign in again.'
    );

    this.router.navigate(['/login'], {
      queryParams: { returnUrl: safeReturnUrl(this.router.url) }
    });
  }

  private isAuthEndpoint(req: HttpRequest<any>): boolean {
    const url = req.url.toLowerCase();

    return url.includes('/api/auth/login') ||
      url.includes('/api/auth/register') ||
      url.includes('/api/auth/refresh') ||
      url.includes('/api/auth/logout') ||
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');
  }
}
