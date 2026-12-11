import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import {
  GAME_METADATA_CACHE,
  GAME_PROGRESS_CACHE,
  GameMetadataCache,
  GameProgressCache,
  provideSteamAchievements
} from '@steam-achievements/data-access';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';

export const TEST_STEAM_ID = '76561197960287930';
export const TEST_STORAGE_PREFIX = 'test-';

/** In-memory stand-in for the IndexedDB progress cache. */
export const memoryProgressCache = (): GameProgressCache => {
  const data = new Map<string, Awaited<ReturnType<GameProgressCache['load']>>>();
  return {
    load: async (steamId) => data.get(steamId) ?? [],
    save: async (steamId, progress) => {
      data.set(steamId, progress);
    },
    clear: async (steamId) => {
      data.delete(steamId);
    }
  };
};

/** In-memory stand-in for the IndexedDB metadata cache. */
export const memoryMetadataCache = (): GameMetadataCache => {
  const data = new Map<number, Awaited<ReturnType<GameMetadataCache['loadAll']>>[number]>();
  return {
    loadAll: async () => [...data.values()],
    saveMany: async (metadata) => {
      metadata.forEach((m) => data.set(m.appId, m));
    }
  };
};

/** Providers for page specs: fake HTTP, test API URL and a remembered profile. */
export function providePageTesting(): (Provider | EnvironmentProviders)[] {
  localStorage.setItem(`${TEST_STORAGE_PREFIX}steam-id`, JSON.stringify(TEST_STEAM_ID));
  return [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideRouter([]),
    provideNoopAnimations(),
    provideSteamAchievements({ apiBaseUrl: '/api', metadataRequestsPerSecond: 10_000 }),
    getLocalStorageToken(TEST_STORAGE_PREFIX),
    { provide: GAME_PROGRESS_CACHE, useFactory: memoryProgressCache },
    { provide: GAME_METADATA_CACHE, useFactory: memoryMetadataCache }
  ];
}
