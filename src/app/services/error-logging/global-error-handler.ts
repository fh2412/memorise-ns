import { ErrorHandler, Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ErrorReportingService, isChunkLoadError } from './error-reporting';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly reporter = inject(ErrorReportingService);

  handleError(error: unknown): void {
    console.error(error); // keep the default console behaviour

    // zone.js wraps unhandled promise rejections; report the original error
    const rejection = (error as { rejection?: unknown })?.rejection;
    const actual = rejection ?? error;

    const source = isChunkLoadError(actual)
      ? 'chunk-load'
      : actual instanceof HttpErrorResponse
        ? 'http'
        : rejection !== undefined
          ? 'promise'
          : 'error-handler';

    this.reporter.report(actual, source);
  }
}