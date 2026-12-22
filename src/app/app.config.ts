import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideHttpClient,
  withInterceptors,
  HTTP_INTERCEPTORS,
} from '@angular/common/http';
import { routes } from './app.routes';
import { HttpErrorInterceptor } from './http-error.interceptor';
import { environment } from '../environments/environment';
import { demoBackendInterceptor } from './demo/demo-backend.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    // 線上展示版（GitHub Pages）掛上示範後端；本機開發不掛，照常連 Spring Boot
    provideHttpClient(
      withInterceptors(environment.useDemoBackend ? [demoBackendInterceptor] : []),
    ),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: HttpErrorInterceptor,
      multi: true,
    },
  ],
};
