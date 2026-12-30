import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheet, MatBottomSheetModule, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { Friend } from '@models/userInterface.model';
import { FriendCardComponent } from '../friend-card/friend-card.component';

interface FriendRequestsData {
  friends: Friend[];
  onFriendsChanged: (friends: Friend[]) => void;
}

@Component({
  selector: 'app-friend-requests-bottom-sheet',
  imports: [FriendCardComponent],
  template: `
    <div class="bottom-sheet-content">
      <app-friend-card
        [friends]="currentFriends()"
        title="Ingoing Requests"
        buttonText="Accept"
        requestedText="Accepted"
        buttonIcon="person_add"
        [declineButton]="true"
        (friendsChanged)="onFriendsChanged($event)" />
    </div>
  `,
  styles: `
    .bottom-sheet-content {
      min-height: 200px;
      padding: 8px 0 calc(8px + env(safe-area-inset-bottom, 0px));
    }

    @media (min-width: 960px) {
      .bottom-sheet-content {
        min-width: 600px;
      }
    }
  `,
})
export class FriendRequestsBottomSheetComponent {
  private readonly data = inject<FriendRequestsData>(MAT_BOTTOM_SHEET_DATA);
  private readonly bottomSheetRef =
    inject<MatBottomSheetRef<FriendRequestsBottomSheetComponent>>(MatBottomSheetRef);

  readonly currentFriends = signal<Friend[]>([...this.data.friends]);

  onFriendsChanged(updatedFriends: Friend[]): void {
    this.currentFriends.set(updatedFriends);
    this.data.onFriendsChanged(updatedFriends);

    if (updatedFriends.length === 0) {
      this.bottomSheetRef.dismiss();
    }
  }
}

@Component({
  selector: 'app-ingoing-requests',
  imports: [MatCardModule, MatIconModule, MatBadgeModule, MatBottomSheetModule, MatRippleModule],
  templateUrl: './ingoing-requests.component.html',
  styleUrl: './ingoing-requests.component.scss',
})
export class IngoingRequestsComponent {
  readonly ingoingFriends = input<Friend[]>([]);
  readonly friendsUpdated = output<Friend[]>();

  readonly count = computed(() => this.ingoingFriends().length);

  private readonly bottomSheet = inject(MatBottomSheet);

  openBottomSheet(): void {
    this.bottomSheet.open<FriendRequestsBottomSheetComponent, FriendRequestsData>(
      FriendRequestsBottomSheetComponent,
      {
        data: {
          friends: this.ingoingFriends(),
          onFriendsChanged: (friends) => this.friendsUpdated.emit(friends),
        },
      },
    );
  }
}