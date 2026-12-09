import { InjectionToken } from '@angular/core';
import { GameProgress } from '@steam-achievements/models';
import { createStore, del, get, set, UseStore } from 'idb-keyval';

/** Progress for one game, plus when it was checked (unix seconds) so it can be refreshed after play. */
export interface CachedGameProgress extends GameProgress {
  checkedAt: number;
  /**
   * Set once the check also asked for the game's global unlock rates (rarest unlock, average and
   * median). Progress cached before that existed is checked once more.
   */
  globalRatesChecked?: boolean;
}

/** Where crawled progress is kept between visits. */
export interface GameProgressCache {
  load(steamId: string): Promise<CachedGameProgress[]>;
  save(steamId: string, progress: CachedGameProgress[]): Promise<void>;
  clear(steamId: string): Promise<void>;
}

/**
 * IndexedDB cache with one record per Steam profile, so a library of hundreds of games loads in a
 * single read. IndexedDB (via idb-keyval, as DCD does) instead of localStorage because it's
 * asynchronous, stores structured data without JSON strings and has far more room.
 */
export class IndexedDbGameProgressCache implements GameProgressCache {
  private store: UseStore | undefined;

  load(steamId: string): Promise<CachedGameProgress[]> {
    return get<CachedGameProgress[]>(steamId, this.db()).then((progress) => progress ?? []);
  }

  save(steamId: string, progress: CachedGameProgress[]): Promise<void> {
    return set(steamId, progress, this.db());
  }

  clear(steamId: string): Promise<void> {
    return del(steamId, this.db());
  }

  /** Opened on first use, so nothing touches IndexedDB until progress is needed. */
  private db(): UseStore {
    this.store ??= createStore('steam-achievements', 'game-progress');
    return this.store;
  }
}

export const GAME_PROGRESS_CACHE = new InjectionToken<GameProgressCache>('GAME_PROGRESS_CACHE', {
  providedIn: 'root',
  factory: () => new IndexedDbGameProgressCache()
});
