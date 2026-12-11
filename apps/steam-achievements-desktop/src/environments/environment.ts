/**
 * Development settings. Electron loads the app from the dev server or from disk, not from the
 * API's origin, so it needs the API's full URL. Never put the Steam API key here: it stays in the
 * proxy API.
 */
export const environment = {
  apiBaseUrl: 'http://localhost:3333/api'
};
