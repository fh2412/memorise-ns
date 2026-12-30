import { computed, Injectable, signal, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { AccountType, UserStorageData } from '../models/billing.model';
import { UserService } from './userService';

const GiB = 1024 ** 3;

@Injectable({
  providedIn: 'root'
})
export class BillingService {
  private userService = inject(UserService);

  private userId = toSignal(this.userService.userId$, { requireSync: true });

  private storageResource = rxResource({
    params: () => this.userId() ?? undefined,
    stream: ({ params }) => this.userService.getUserAccountType(params),
  });

  private userStorageData = computed(() =>
    this.storageResource.hasValue() ? this.storageResource.value() : null,
  );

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


  setStorageUsedBytes(storageUsedBytes: number): void {
    this.storageResource.update(current => current && { ...current, storageUsedBytes });
  }

  reload(): void {
    this.storageResource.reload();
  }
}
