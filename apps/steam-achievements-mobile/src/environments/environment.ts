/**
 * Development settings. The app runs inside a device webview, not on the API's origin, so it needs
 * the API's full URL. On an Android emulator use http://10.0.2.2:3333/api; on a phone, your
 * computer's LAN address. Never put the Steam API key here: it stays in the proxy API.
 */
export const environment = {
  apiBaseUrl: 'http://localhost:3333/api'
};
