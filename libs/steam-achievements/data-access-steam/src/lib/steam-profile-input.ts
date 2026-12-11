export type SteamProfileInput = { kind: 'steamId'; steamId: string } | { kind: 'vanity'; vanity: string };

const STEAM_ID = /^\d{17}$/;
const PROFILE_URL = /steamcommunity\.com\/profiles\/(\d{17})/i;
const VANITY_URL = /steamcommunity\.com\/id\/([^/?#\s]+)/i;

/**
 * Reads what a person typed to find their profile: a 17-digit Steam id, a profile URL
 * (steamcommunity.com/profiles/<id> or /id/<name>) or a bare custom profile name.
 * Returns undefined for blank input.
 */
export function parseSteamProfileInput(raw: string): SteamProfileInput | undefined {
  const value = raw.trim();
  if (!value) {
    return undefined;
  }
  const profileUrl = value.match(PROFILE_URL);
  if (profileUrl) {
    return { kind: 'steamId', steamId: profileUrl[1] };
  }
  const vanityUrl = value.match(VANITY_URL);
  if (vanityUrl) {
    return { kind: 'vanity', vanity: vanityUrl[1] };
  }
  return STEAM_ID.test(value) ? { kind: 'steamId', steamId: value } : { kind: 'vanity', vanity: value };
}
