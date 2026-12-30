import { Component, inject, viewChild } from '@angular/core';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { filter, map } from 'rxjs/operators';
import { ThemeService } from '@services/theme.service';
import { MatSidenavContainer, MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { MatToolbar } from '@angular/material/toolbar';
import { MatNavList, MatListItem } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { FeedbackButtonComponent } from '../feedback-button/feedback-button.component';
import { ThemeSwitcherComponent } from '../theme-switcher/theme-switcher.component';
import { SubscriptionStatusComponent } from '../subscription-status/subscription-status.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatIconButton } from '@angular/material/button';
import { UserService } from '@services/userService';

@Component({
  selector: 'app-main-nav',
  templateUrl: './mainnav.component.html',
  styleUrls: ['./mainnav.component.scss'],
  imports: [
    MatSidenavContainer,
    MatSidenav,
    MatToolbar,
    MatNavList,
    MatListItem,
    MatIcon,
    FeedbackButtonComponent,
    ThemeSwitcherComponent,
    SubscriptionStatusComponent,
    MatSidenavContent,
    RouterOutlet,
    RouterLink,
    MatIconButton,
  ],
})
export class MainNavComponent {
  private readonly content = viewChild(MatSidenavContent);
  readonly drawer = viewChild(MatSidenav);
  protected readonly themeService = inject(ThemeService);

  protected readonly userId = toSignal(inject(UserService).userId$, { requireSync: true });

  protected readonly isHandset = toSignal(
    inject(BreakpointObserver).observe(Breakpoints.Handset).pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  constructor() {
    inject(Router).events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        this.content()?.scrollTo({ top: 0 });
        this.closeOnHandset();
      });
  }

  protected closeOnHandset(): void {
    if (this.isHandset()) this.drawer()?.close();
  }
}
