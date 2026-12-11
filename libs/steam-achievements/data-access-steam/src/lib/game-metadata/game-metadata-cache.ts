import { InjectionToken } from '@angular/core';
import { GameMetadata } from '@steam-achievements/models';
import { createStore, entries, setMany, UseStore } from 'idb-keyval';

/** Metadata for one game plus when it was fetched (unix seconds). */
export interface CachedGameMetadata extends GameMetadata {
  fetchedAt: number;
}

/** Where fetched metadata is kept. Metadata is about games, not players, so it's shared by profiles. */
export interface GameMetadataCache {
  loadAll(): Promise<CachedGameMetadata[]>;
  saveMany(metadata: CachedGameMetadata[]): Promise<void>;
}

/** IndexedDB, one record per Steam app id (its own database, next to the progress cache). */
export class IndexedDbGameMetadataCache implements GameMetadataCache {
  private store: UseStore | undefined;

  async loadAll(): Promise<CachedGameMetadata[]> {
    return (await entries<number, CachedGameMetadata>(this.db())).map(([, value]) => value);
  }

  saveMany(metadata: CachedGameMetadata[]): Promise<void> {
    return setMany(
      metadata.map((m) => [m.appId, m]),
      this.db()
    );
  }

  private db(): UseStore {
    this.store ??= createStore('steam-achievements-metadata', 'game-metadata');
    return this.store;
  }
}

export const GAME_METADATA_CACHE = new InjectionToken<GameMetadataCache>('GAME_METADATA_CACHE', {
  providedIn: 'root',
  factory: () => new IndexedDbGameMetadataCache()
});
