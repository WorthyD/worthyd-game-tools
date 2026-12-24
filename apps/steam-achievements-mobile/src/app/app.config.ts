import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideSteamAchievements } from '@steam-achievements/data-access';
import { steamAchievementsRoutes } from '@steam-achievements/shell';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';
import { environment } from '../environments/environment';

/** Same pages as the web app; Capacitor wraps the build in native Android and iOS shells. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withFetch()),
    provideRouter(steamAchievementsRoutes, withComponentInputBinding()),
    getLocalStorageToken('steam-achievements-'),
    provideSteamAchievements({ apiBaseUrl: environment.apiBaseUrl })
  ]
};
