import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideSteamAchievements } from '@steam-achievements/data-access';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';

export const TEST_STEAM_ID = '76561197960287930';
export const TEST_STORAGE_PREFIX = 'test-';

/** Providers for page specs: fake HTTP, test API URL and a remembered profile. */
export function providePageTesting(): (Provider | EnvironmentProviders)[] {
  localStorage.setItem(`${TEST_STORAGE_PREFIX}steam-id`, JSON.stringify(TEST_STEAM_ID));
  return [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideRouter([]),
    provideNoopAnimations(),
    provideSteamAchievements({ apiBaseUrl: '/api' }),
    getLocalStorageToken(TEST_STORAGE_PREFIX)
  ];
}
