import { GameMetadata } from '@steam-achievements/models';

/** What one source knows about a game; the service merges these into a GameMetadata. */
export type GameMetadataPatch = Partial<Omit<GameMetadata, 'appId' | 'sources'>>;

/**
 * One place game metadata comes from (IGDB, and later others). A source gets a batch of Steam app
 * ids and returns what it found; a game it has nothing for is simply left out of the map.
 */
export interface GameMetadataSource {
  /** Short id recorded in GameMetadata.sources, e.g. 'igdb'. */
  readonly name: string;
  fetch(appIds: number[]): Promise<Map<number, GameMetadataPatch>>;
}

/** An error with the HTTP status the proxy should answer with. */
export class GameMetadataError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'GameMetadataError';
  }
}
