import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const token = localStorage.getItem('taskflow_token');

  let authReq = req;
  if (token) {
    authReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/auth/login') ||
        req.url.includes('/auth/admin/login') ||
        req.url.includes('/auth/register') ||
        req.url.includes('/auth/signup') ||
        req.url.includes('/auth/me');

      if (error.status === 401 && !isAuthEndpoint) {
        // Token expired or invalid: clear all persisted auth keys consistently
        localStorage.removeItem('taskflow_token');
        localStorage.removeItem('taskflow_ng_auth');
        localStorage.removeItem('taskflow_ng_user');

        if (!router.url.includes('/login') && !router.url.includes('/admin/login')) {
          const target = router.url.startsWith('/admin') ? '/admin/login' : '/login';
          router.navigate([target]);
        }
      }
      return throwError(() => error);
    })
  );
};
