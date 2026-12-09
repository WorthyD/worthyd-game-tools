import { OwnedGame } from '@steam-achievements/models';
import { CachedGameProgress } from './game-progress-cache';

/**
 * Whether a game's progress has to be fetched: never checked yet, cached before the rarest unlock
 * was tracked, or played since it was last checked. Steam only changes achievements while you play, so nothing else triggers a refresh.
 */
export function needsProgressRefresh(game: OwnedGame, cached: CachedGameProgress | undefined): boolean {
  if (!cached) {
    return true;
  }
  if (cached.hasAchievements && cached.unlockedCount > 0 && !cached.rarityChecked) {
    return true;
  }
  return (game.lastPlayedAt ?? 0) > cached.checkedAt;
}

/** Most recently played first, so the games people care about fill in first. */
export function crawlOrder(a: OwnedGame, b: OwnedGame): number {
  return (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || b.playtimeMinutes - a.playtimeMinutes;
}

export function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
