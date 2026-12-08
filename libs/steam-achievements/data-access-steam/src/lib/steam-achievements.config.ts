import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface SteamAchievementsConfig {
  /**
   * Where the proxy API lives, ending in /api. The web app uses '/api' (same origin, dev-server
   * proxy); mobile and desktop need an absolute URL because they don't run on the API's origin.
   */
  apiBaseUrl: string;
}

export const STEAM_ACHIEVEMENTS_CONFIG = new InjectionToken<SteamAchievementsConfig>('STEAM_ACHIEVEMENTS_CONFIG');

/** Everything a client app needs to talk to the Steam achievements proxy API. */
export function provideSteamAchievements(config: SteamAchievementsConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: STEAM_ACHIEVEMENTS_CONFIG, useValue: { apiBaseUrl: config.apiBaseUrl.replace(/\/+$/, '') } }
  ]);
}
