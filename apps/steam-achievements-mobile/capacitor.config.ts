import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor wraps this app's web build in native Android and iOS projects. Create them once with
 * `npx nx run steam-achievements-mobile:cap-add android` (or ios); they land next to this file.
 */
const config: CapacitorConfig = {
  appId: 'dev.worthyd.steamachievements',
  appName: 'Steam Achievement Tracker',
  webDir: '../../dist/apps/steam-achievements-mobile/browser'
};

export default config;
