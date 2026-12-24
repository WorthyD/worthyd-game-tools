import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideSteamAchievements } from '@steam-achievements/data-access';
import { steamAchievementsRoutes } from '@steam-achievements/shell';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withFetch()),
    provideRouter(steamAchievementsRoutes, withComponentInputBinding()),
    getLocalStorageToken('steam-achievements-'),
    // Same origin as the API: the dev server proxies /api to steam-achievements-api (proxy.conf.json),
    // and in production put the API behind the same host at /api.
    provideSteamAchievements({ apiBaseUrl: '/api' })
  ]
};
