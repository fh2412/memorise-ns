import { HttpClient } from '@angular/common/http';
import { computed, Injectable, signal, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { AccountType, UserStorageData } from '../models/billing.model';

const GiB = 1024 ** 3;

@Injectable({
  providedIn: 'root'
})
export class BillingService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/billing`;

  private userStorageData = signal<UserStorageData | null>(null);

  readonly accountType = computed(() => this.userStorageData()?.accountType ?? AccountType.FREE);

  readonly storageUsedBytes = computed(() => this.userStorageData()?.storageUsedBytes ?? 0);

  /** Plan limit in bytes. Infinity for UNLIMITED. */
  readonly storageLimitBytes = computed(() => {
    // TODO: once the backend sends a reliable limit (model field `stroageMaxBytes` has a typo), use that instead.
    switch (this.accountType()) {
      case AccountType.UNLIMITED: return Infinity;
      case AccountType.PRO: return 50 * GiB;
      case AccountType.FREE: return 5 * GiB;
      default: return 0;
    }
  });

  /**
   * Bytes the user can still upload.
   * Infinity while storage data isn't loaded – the backend enforces the real limit anyway.
   */
  readonly remainingBytes = computed(() => {
    if (!this.userStorageData()) return Infinity;
    return Math.max(0, this.storageLimitBytes() - this.storageUsedBytes());
  });

  readonly storageUsedGB = computed(() => this.storageUsedBytes() / GiB);

  /** FIX: previously returned raw bytes. Now GB, Infinity for UNLIMITED. */
  readonly storageMaxGB = computed(() => this.storageLimitBytes() / GiB);

  readonly canCreateNewMemory = computed(() => !!this.userStorageData() && this.remainingBytes() > 0);

  readonly storageStatusMessage = computed(() => {
    if (!this.userStorageData()) return '';
    const used = this.storageUsedGB().toFixed(2);
    const max = this.storageMaxGB();
    return Number.isFinite(max)
      ? `Storage: ${used} GB / ${max} GB`
      : `Storage: ${used} GB (Unlimited)`;
  });


  setUserStorageData(data: UserStorageData): void {
    this.userStorageData.set(data);
  }

  /** Sets the absolute value (e.g. from a backend response). */
  setStorageUsedBytes(storageUsedBytes: number): void {
    this.userStorageData.update(current => current ? { ...current, storageUsedBytes } : current);
  }
}
