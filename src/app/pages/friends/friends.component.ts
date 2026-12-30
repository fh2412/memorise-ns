import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { FriendsService } from '@services/friends.service';
import { UserService } from '@services/userService';
import { ShareFriendCodeDialogComponent } from '@components/_dialogs/share-friend-code-dialog/share-friend-code-dialog.component';
import { Friend } from '@models/userInterface.model';
import { UserInformationComponent } from '../../components/user-information/user-information.component';
import { IngoingRequestsComponent } from '../../components/ingoing-requests/ingoing-requests.component';
import { FriendCardComponent } from '../../components/friend-card/friend-card.component';
import { FriendSearchComponent } from '../../components/friend-search/friend-search.component';

@Component({
  selector: 'app-friends',
  templateUrl: './friends.component.html',
  styleUrl: './friends.component.scss',
  imports: [
    UserInformationComponent,
    MatButton,
    MatIcon,
    MatProgressSpinner,
    IngoingRequestsComponent,
    FriendCardComponent,
    FriendSearchComponent,
  ],
})
export class FriendsComponent {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly friendsService = inject(FriendsService);

  readonly loggedInUserId: string | null =
    inject(UserService).getLoggedInUserId() || null;

  private readonly friendsResource = rxResource({
    params: () => this.loggedInUserId ?? undefined,
    stream: ({ params: userId }) => this.friendsService.getUserFriends(userId),
  });

  private readonly ingoingResource = rxResource({
    params: () => this.loggedInUserId ?? undefined,
    stream: ({ params: userId }) => this.friendsService.getIngoingFriends(userId),
  });

  // value() throws while a resource is in the error state, so check hasValue() first.
  readonly friends = computed<Friend[]>(() =>
    this.friendsResource.hasValue() ? this.friendsResource.value() : [],
  );
  readonly ingoingFriends = computed<Friend[]>(() =>
    this.ingoingResource.hasValue() ? this.ingoingResource.value() : [],
  );

  // 'loading' is the first load only, so a reload doesn't flash the spinner.
  readonly isLoading = computed(
    () =>
      this.friendsResource.status() === 'loading' ||
      this.ingoingResource.status() === 'loading',
  );
  readonly hasError = computed(
    () => !!this.friendsResource.error() || !!this.ingoingResource.error(),
  );

  retry(): void {
    this.friendsResource.reload();
    this.ingoingResource.reload();
  }

  openLinkModal(): void {
    if (!this.loggedInUserId) return;

    this.dialog.open(ShareFriendCodeDialogComponent, {
      data: {
        link: `https://memorise.online/invite/${this.loggedInUserId}`,
        text: 'Your Friendcode:',
      },
      width: '500px',
      maxWidth: '95vw',
    });
  }

  viewProfile(): void {
    console.log('viewProfile clicked: ', this.loggedInUserId);
    if (!this.loggedInUserId) return;
    this.router.navigate(['/userprofile', this.loggedInUserId]);
  }

  onIngoingFriendsUpdated(updatedFriends: Friend[]): void {
    this.ingoingResource.set(updatedFriends);
    // An accepted request also changes the friends list.
    this.friendsResource.reload();
  }
}