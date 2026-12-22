import { Injectable, Injector, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NavigationError, Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { environment } from '../../environments/environment'; //ADJUST PATH

type ReportSource = 'error-handler' | 'http' | 'promise' | 'chunk-load' | 'other';

interface ClientErrorReport {
  message: string;
  name?: string;
  stack?: string;
  route?: string;
  appVersion?: string;
  source?: ReportSource;
  httpMethod?: string;
  httpUrl?: string;
  httpStatus?: number;
}

const CHUNK_LOAD_ERROR =
  /Loading chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;

export const isChunkLoadError = (error: unknown): boolean =>
  CHUNK_LOAD_ERROR.test(String((error as { message?: string })?.message ?? error));

const stripQuery = (url: string) => url.split(/[?#]/)[0];

/** Plain fetch, also usable before Angular has bootstrapped (main.ts). Never throws. */
export const postClientError = async (report: ClientErrorReport, idToken?: string): Promise<void> => {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
    await fetch(`${environment.apiUrl}/client-errors`, {
      method: 'POST',
      headers,
      body: JSON.stringify(report),
      keepalive: true,
    });
  } catch {
    /* reporting must never cause another error */
  }
};

@Injectable({ providedIn: 'root' })
export class ErrorReportingService {
  private readonly injector = inject(Injector); // resolve Auth/Router lazily: avoids DI cycles with ErrorHandler
  private readonly seen = new Set<string>();
  private sentAt: number[] = [];
  private static readonly MAX_PER_MINUTE = 5;
  private static readonly MAX_DISTINCT = 50;

  report(error: unknown, source: ReportSource = 'error-handler'): void {
    try {
      if (!environment.production) return;
      const report = this.toReport(error, source);
      if (!report || !this.allow(report)) return;
      void this.getIdToken().then((token) => postClientError(report, token));
    } catch {
      /* never throw from the reporter */
    }
  }

  /** Call once at startup (app initializer). Reports navigation errors, recovers from stale chunks. */
  watchNavigationErrors(): void {
    this.injector.get(Router).events.subscribe((event) => {
      if (!(event instanceof NavigationError)) return;
      if (isChunkLoadError(event.error)) {
        this.report(event.error, 'chunk-load');
        this.reloadOnce(event.url);
      } else {
        this.report(event.error, 'other');
      }
    });
  }

  private toReport(error: unknown, source: ReportSource): ClientErrorReport | null {
    const base = { route: location.pathname.slice(0, 300), appVersion: environment.APP_VERSION, source };

    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return null; // offline / network: not actionable
      if (error.url?.includes('/client-errors')) return null;
      const httpUrl = stripQuery(error.url ?? '').slice(0, 300);
      return {
        ...base,
        source: 'http',
        name: 'HttpErrorResponse',
        message: `Unhandled HTTP ${error.status} from ${httpUrl || 'unknown URL'}`.slice(0, 1000),
        httpUrl: httpUrl || undefined,
        httpStatus: error.status,
      };
    }

    if (error instanceof Error) {
      return {
        ...base,
        name: (error.name || 'Error').slice(0, 100),
        message: (error.message || 'Unknown error').slice(0, 1000),
        stack: error.stack?.slice(0, 8000),
      };
    }

    return { ...base, name: 'NonErrorThrown', message: (String(error) || 'Unknown error').slice(0, 1000) };
  }

  private allow(report: ClientErrorReport): boolean {
    const key = `${report.name}|${report.message}`;
    if (this.seen.has(key) || this.seen.size >= ErrorReportingService.MAX_DISTINCT) return false;
    const now = Date.now();
    this.sentAt = this.sentAt.filter((t) => now - t < 60_000);
    if (this.sentAt.length >= ErrorReportingService.MAX_PER_MINUTE) return false;
    this.seen.add(key);
    this.sentAt.push(now);
    return true;
  }

  private async getIdToken(): Promise<string | undefined> {
    try {
      return await this.injector.get(Auth, null)?.currentUser?.getIdToken();
    } catch {
      return undefined; // auth broken or token refresh failed: report anonymously
    }
  }

  private reloadOnce(targetUrl: string): void {
    const KEY = 'memorise-chunk-reload';
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 10_000) return; // already reloaded just now: don't loop
    sessionStorage.setItem(KEY, String(Date.now()));
    location.assign(targetUrl);
  }
}