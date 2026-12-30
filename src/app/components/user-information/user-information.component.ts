import { Component, OnInit, computed, inject } from '@angular/core';
import { UserService } from '@services/userService';
import { Router } from '@angular/router';
import { MemoriseUser } from '@models/userInterface.model';
import { take } from 'rxjs/operators';
import { MatCard, MatCardTitle, MatCardSubtitle } from '@angular/material/card';
import { MatButton } from '@angular/material/button';
import { MatList, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { DatePipe } from '@angular/common';
import { UnlimitedBadgeComponent } from "@components/badges/unlimited-badge/unlimited-badge.component";
import { ProBadgeComponent } from "@components/badges/pro-badge/pro-badge.component";
import { rxResource } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-user-information',
  templateUrl: './user-information.component.html',
  styleUrls: ['./user-information.component.scss'],
  imports: [MatCard, MatCardTitle, MatCardSubtitle, MatButton, MatList, MatListItem, MatIcon, MatListItemIcon, MatListItemTitle, DatePipe, UnlimitedBadgeComponent, ProBadgeComponent]
})
export class UserInformationComponent {
  private userService = inject(UserService);
  private router = inject(Router);

  private readonly loggedInUserId = this.userService.getLoggedInUserId();

  readonly userResource = rxResource({
    params: () => this.loggedInUserId ?? undefined,
    stream: ({ params }) => this.userService.getUser(params),
  });

  readonly user = computed(() =>
    this.userResource.hasValue() ? this.userResource.value() : undefined,
  );

  navigateToUserProfile(): void {
    const id = this.user()?.user_id;
    if (id) this.router.navigate(['/userprofile', id]);
  }
}
