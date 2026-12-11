import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { provideSteamAchievements } from '@steam-achievements/data-access';
import { steamAchievementsRoutes } from '@steam-achievements/shell';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';
import { environment } from '../environments/environment';

/** Same pages as the web app, rendered in Electron. Hash URLs, because packaged builds load from file://. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withFetch()),
    provideRouter(steamAchievementsRoutes, withComponentInputBinding(), withHashLocation()),
    getLocalStorageToken('steam-achievements-'),
    provideSteamAchievements({ apiBaseUrl: environment.apiBaseUrl })
  ]
};
