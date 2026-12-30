import { ErrorHandler, NgModule, inject, provideAppInitializer } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { initializeApp, provideFirebaseApp, getApp } from '@angular/fire/app';
import { provideAppCheck, initializeAppCheck, ReCaptchaEnterpriseProvider } from '@angular/fire/app-check';
import { getAuth, indexedDBLocalPersistence, initializeAuth, provideAuth } from '@angular/fire/auth';
import { provideStorage, getStorage } from '@angular/fire/storage';
import { Capacitor } from '@capacitor/core';

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { GoogleMapsModule } from '@angular/google-maps';
import { RouterModule } from '@angular/router';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { environment } from '../environments/environment';

import { MainNavComponent } from './components/mainnav/mainnav.component';

import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ChangePasswordDialogComponent } from './components/_dialogs/change-password-dialog/change-password-dialog.component';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ImageDialogComponent } from './components/_dialogs/image-dialog/image-dialog.component';
import { provideNativeDateAdapter } from '@angular/material/core';
import { InfoDialogComponent } from './components/_dialogs/info-dialog/info-dialog.component';
import { ConfirmDialogComponent } from './components/_dialogs/confirm-dialog/confirm-dialog.component';
import { ShareFriendCodeDialogComponent } from './components/_dialogs/share-friend-code-dialog/share-friend-code-dialog.component';
import { PinnedDialogComponent } from './components/_dialogs/pinned-dialog/pinned-dialog.component';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { CompanyDialogComponent } from './components/_dialogs/company-dialog/company-dialog.component';
import { FullDescriptionDialogComponent } from './components/_dialogs/full-description-dialog/full-description-dialog.component';
import { authInterceptor } from './services/auth.interceptor';
import { routes } from './app-routing.module';
import { FriendPreviewComponent } from './components/friend-preview/friend-preview.component';
import { FeedbackButtonComponent } from "./components/feedback-button/feedback-button.component";
import { ThemeSwitcherComponent } from "./components/theme-switcher/theme-switcher.component";
import { SubscriptionStatusComponent } from "./components/subscription-status/subscription-status.component";
import { initializeUserData } from './app.initializer';
import { UploadIndicatorComponent } from '@components/upload-indicator/upload-indicator.component';
import { appCheckInterceptor } from '@services/app-check.interceptor';
import { ErrorReportingService, isChunkLoadError } from '@services/error-logging/error-reporting';
import { GlobalErrorHandler } from '@services/error-logging/global-error-handler';

@NgModule({
    declarations: [AppComponent],
    bootstrap: [AppComponent],
    imports: [
        BrowserModule,
        RouterModule.forRoot(routes, {
            errorHandler: (error) => {
                console.error('Navigation Error:', error);
                if (!isChunkLoadError(error)) alert('A navigation error occurred. Please try again later.');
            },
        }),
        AppRoutingModule,
        MatSidenavModule,
        MatIconModule,
        MatToolbarModule,
        MatListModule,
        MatDialogModule,
        MatFormFieldModule,
        FormsModule,
        MatButtonModule,
        MatInputModule,
        ReactiveFormsModule,
        MatSelectModule,
        MatProgressBarModule,
        GoogleMapsModule,
        MatCheckboxModule,
        ConfirmDialogComponent,
        FullDescriptionDialogComponent,
        ImageDialogComponent,
        InfoDialogComponent,
        ShareFriendCodeDialogComponent,
        FriendPreviewComponent,
        FeedbackButtonComponent,
        ThemeSwitcherComponent,
        SubscriptionStatusComponent,
        MainNavComponent,
        ChangePasswordDialogComponent,
        PinnedDialogComponent,
        CompanyDialogComponent,
        UploadIndicatorComponent
    ],
    providers: [
        provideFirebaseApp(() => initializeApp(environment.firebase)),
        provideAppCheck(() => {
            if (environment.appCheckDebugToken) {
                (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = environment.appCheckDebugToken;
            }
            return initializeAppCheck(getApp(), {
                provider: new ReCaptchaEnterpriseProvider(environment.recaptchaSiteKey),
                isTokenAutoRefreshEnabled: true,
            });
        }),
        provideAuth(() =>
            Capacitor.isNativePlatform()
                ? initializeAuth(getApp(), { persistence: indexedDBLocalPersistence })
                : getAuth()
        ),
        provideStorage(() => getStorage()),
        provideNativeDateAdapter(),
        provideHttpClient(withInterceptors([authInterceptor, appCheckInterceptor])),
        provideAppInitializer(initializeUserData),
        { provide: ErrorHandler, useClass: GlobalErrorHandler },
        provideAppInitializer(() => inject(ErrorReportingService).watchNavigationErrors()),
    ]
})
export class AppModule { }