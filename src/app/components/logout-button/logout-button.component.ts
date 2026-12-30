import { Component, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmationDialogData } from '../_dialogs/confirm-dialog/confirm-dialog.component';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { UserService } from '@services/userService';

@Component({
  selector: 'app-logout-button',
  templateUrl: './logout-button.component.html',
  styleUrls: ['./logout-button.component.scss'],
  imports: [
    MatIconModule,
    MatButtonModule
  ]
})
export class LogoutButtonComponent {
  private auth = inject(Auth);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private userService = inject(UserService);

  /**
   * Handles the click event for logout, displaying a confirmation dialog.
   */
  onLogoutClick(): void {
    const dialogRef = this.openConfirmationDialog();

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.logout();
      }
    });
  }

  /**
   * Logs the user out and navigates to the login page. Handles errors gracefully.
   */
  private logout(): void {
    this.userService.clearLoggedInUserId(); // Clear the logged-in user ID from UserService
    this.auth.signOut()
      .then(() => {
        this.router.navigate(['/login']);
      })
      .catch((error: unknown) => {
        console.error('Error during logout:', error);
        // Optional: Add user feedback or error tracking here.
      });
  }

  /**
   * Opens a confirmation dialog and returns the dialog reference.
   * @returns The MatDialogRef for the confirmation dialog.
   */
  private openConfirmationDialog() {
    const confirmationData: ConfirmationDialogData = this.getConfirmationDialogData();

    return this.dialog.open(ConfirmDialogComponent, {
      width: '430px',
      data: confirmationData,
    });
  }

  /**
   * Provides the configuration data for the confirmation dialog.
   * @returns The confirmation dialog data object.
   */
  private getConfirmationDialogData(): ConfirmationDialogData {
    return {
      title: 'Confirm Logout',
      message: 'Are you sure you want to log out?'
    };
  }
}
