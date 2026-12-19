import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AppCheck, getToken } from '@angular/fire/app-check';
import { catchError, from, of, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';

export const appCheckInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const appCheck = inject(AppCheck);
  return from(getToken(appCheck, false)).pipe(
    switchMap(({ token }) => next(req.clone({ setHeaders: { 'X-Firebase-AppCheck': token } }))),
    // no token → send without header; the backend decides (monitor vs. enforce)
    catchError(() => of(null).pipe(switchMap(() => next(req)))),
  );
};