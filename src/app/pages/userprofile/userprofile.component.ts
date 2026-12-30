import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIcon } from '@angular/material/icon';
import { MatCard, MatCardContent, MatCardTitle, MatCardSubtitle } from '@angular/material/card';
import { MatButton } from '@angular/material/button';
import { MatList, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { MatTabGroup, MatTab, MatTabContent } from '@angular/material/tabs';
import { concat, finalize, map } from 'rxjs';

import { UserService } from '@services/userService';
import { FileUploadService } from '@services/file-upload.service';
import { MemoryService } from '@services/memory.service';
import { PinnedMemoryService } from '@services/pinnedMemorService';
import { EditUserDialogComponent } from '@components/_dialogs/edit-user-dialog/edit-user-dialog.component';
import { ChangePasswordDialogComponent } from '@components/_dialogs/change-password-dialog/change-password-dialog.component';
import { PinnedDialogComponent, PinnedMemory } from '@components/_dialogs/pinned-dialog/pinned-dialog.component';
import { UnlimitedBadgeComponent } from '@components/badges/unlimited-badge/unlimited-badge.component';
import { ProBadgeComponent } from '@components/badges/pro-badge/pro-badge.component';
import { LoadingSpinnerComponent } from '@components/loading-spinner/loading-spinner.component';
import { MemoriseUser } from '@models/userInterface.model';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { LogoutButtonComponent } from '../../components/logout-button/logout-button.component';
import { PinCardComponent } from '../../components/pin-card/pin-card.component';
import { VisitedCountryMapComponent } from '../../components/visited-country-map/visited-country-map.component';

@Component({
  selector: 'app-userprofile',
  templateUrl: './userprofile.component.html',
  styleUrl: './userprofile.component.scss',
  imports: [
    DatePipe, MatIcon, MatCard, MatCardContent, MatCardTitle, MatCardSubtitle, MatButton,
    MatList, MatListItem, MatListItemIcon, MatListItemTitle, MatTabGroup, MatTab, MatTabContent,
    BackButtonComponent, LogoutButtonComponent, PinCardComponent, VisitedCountryMapComponent,
    UnlimitedBadgeComponent, ProBadgeComponent, LoadingSpinnerComponent,
  ],
})
export class UserProfileComponent {
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly userService = inject(UserService);
  private readonly memoryService = inject(MemoryService);
  private readonly pinnedService = inject(PinnedMemoryService);
  private readonly fileUploadService = inject(FileUploadService);
  private readonly route = inject(ActivatedRoute);

  private readonly loggedInUserId = this.userService.getLoggedInUserId();
  private readonly userId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('userId') ?? undefined)),
  );
  readonly isOwnProfile = computed(
    () => !!this.loggedInUserId && this.loggedInUserId === this.userId(),
  );
  readonly isUploading = signal(false);

  private readonly userResource = rxResource({
    params: () => this.userId(),
    stream: ({ params }) => this.userService.getUser(params),
  });
  private readonly pinnedResource = rxResource({
    params: () => this.userId(),
    stream: ({ params }) => this.pinnedService.getPinnedMemories(params),
  });
  private readonly memoriesResource = rxResource({
    params: () => this.userId(),
    stream: ({ params }) => this.memoryService.getMemoriesSearchData(params, true),
  });

  readonly user = computed(() =>
    this.userResource.hasValue() ? this.userResource.value() : undefined,
  );
  readonly userFailed = computed(() => !!this.userResource.error());
  readonly pinsFailed = computed(() => !!this.pinnedResource.error());
  private readonly pinnedMemories = computed(() =>
    this.pinnedResource.hasValue() ? this.pinnedResource.value() : [],
  );
  readonly memoriesToDisplay = computed(() =>
    this.pinnedService.getPinnedMemoriesWithPlacholders(this.pinnedMemories()),
  );

  retryUser(): void {
    this.userResource.reload();
  }

  retryPins(): void {
    this.pinnedResource.reload();
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const user = this.user();
    if (!file || !user) return;

    this.isUploading.set(true);
    this.fileUploadService.uploadProfilePicture(file, user.user_id).subscribe({
      next: ({ profileUrl, thumbnailUrl }) => {
        this.isUploading.set(false);
        this.userService.updateUserProfilePic(user.user_id, profileUrl, thumbnailUrl).subscribe({
          next: () => {
            this.userResource.update((u) => u && { ...u, profilepic: profileUrl });
            this.showSnackBar('Profile picture updated successfully.');
          },
          error: () => this.showSnackBar('Error updating profile picture.'),
        });
      },
      error: (error) => {
        console.error('Upload failed', error);
        this.isUploading.set(false);
        this.showSnackBar('Upload failed.');
      },
    });
    input.value = ''; // allows picking the same file again
  }

  openPasswordChangeDialog(): void {
    const ref = this.dialog.open(ChangePasswordDialogComponent, { width: '500px', maxWidth: '95vw' });
    ref.componentInstance.updateUserPassword.subscribe(() =>
      this.showSnackBar('Password changed successfully!'),
    );
  }

  openEditDialog(): void {
    const user = this.user();
    if (!user) return;

    const ref = this.dialog.open(EditUserDialogComponent, {
      width: '600px',
      maxWidth: '95vw',
      data: { ...user },
    });
    ref.componentInstance.updateUserData.subscribe((updated: MemoriseUser) => {
      this.userService.updateUser(user.user_id, updated).subscribe({
        next: () => {
          this.userResource.update((u) => u && { ...u, ...updated });
          this.showSnackBar('Profile updated successfully.');
        },
        error: () => this.showSnackBar('Error updating profile.'),
      });
    });
  }

  openPinsDialog(): void {
    const memories = this.memoriesResource.hasValue() ? this.memoriesResource.value() : [];
    if (memories.length === 0) {
      this.showSnackBar(
        this.memoriesResource.isLoading()
          ? 'Your memories are still loading.'
          : this.memoriesResource.error()
            ? 'Error loading memories.'
            : 'You must first add memories before you can pin some!',
      );
      return;
    }

    this.dialog
      .open(PinnedDialogComponent, {
        width: '600px',
        maxWidth: '95vw',
        data: { memories, pinned: this.pinnedMemories() },
      })
      .afterClosed()
      .subscribe((result?: PinnedMemory[]) => {
        if (result) this.savePins(result);
      });
  }

  /** Removes first, then adds, then reloads the pins once. */
  private savePins(result: PinnedMemory[]): void {
    const userId = this.userId();
    if (!userId) return;

    const oldIds = new Set(this.pinnedMemories().map((m) => m.memory_id));
    const newIds = new Set(result.map((item) => item.id));
    const removals = [...oldIds]
      .filter((id) => !newIds.has(id))
      .map((id) => this.pinnedService.deletePinnedMemory(userId, id));
    const additions = [...newIds]
      .filter((id) => !oldIds.has(id))
      .map((id) => this.pinnedService.createPinnedMemory(userId, id));

    concat(...removals, ...additions)
      .pipe(finalize(() => this.pinnedResource.reload()))
      .subscribe({ error: () => this.showSnackBar('Error saving pinned memories.') });
  }

  private showSnackBar(message: string): void {
    this.snackBar.open(message, 'Close', { duration: 3000 });
  }
}