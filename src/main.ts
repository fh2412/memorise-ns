import { provideZoneChangeDetection } from '@angular/core';
import { platformBrowser } from '@angular/platform-browser';
import { AppModule } from './app/app.module';
import { environment } from './environments/environment';
import { postClientError } from '@services/error-logging/error-reporting';


platformBrowser()            // keep your existing bootstrap call
  .bootstrapModule(AppModule)
  .catch((err: unknown) => {
    console.error(err);
    if (!environment.production) return;
    const e = err instanceof Error ? err : new Error(String(err));
    void postClientError({
      name: e.name, message: (e.message || 'Bootstrap failed').slice(0, 1000), stack: e.stack?.slice(0, 8000),
      route: location.pathname.slice(0, 300), appVersion: environment.APP_VERSION, source: 'other',
    });
  });