import { GameMetadata } from '@steam-achievements/models';
import { GameMetadataError, GameMetadataSource } from './game-metadata-source';

/** Most app ids one request may ask about. */
export const MAX_METADATA_APP_IDS = 100;

/**
 * Asks every configured source about a batch of games and merges the answers, later sources
 * filling only what earlier ones left empty. A failing source fails the whole batch, so a client
 * never caches a half answer and simply asks again later.
 */
export class GameMetadataService {
  constructor(private readonly sources: GameMetadataSource[]) {}

  get sourceNames(): string[] {
    return this.sources.map((s) => s.name);
  }

  async getMetadata(appIds: number[]): Promise<GameMetadata[]> {
    const ids = [...new Set(appIds)];
    if (ids.length === 0 || ids.length > MAX_METADATA_APP_IDS || !ids.every((id) => Number.isInteger(id) && id > 0)) {
      throw new GameMetadataError(`Pass 1 to ${MAX_METADATA_APP_IDS} Steam app ids.`, 400);
    }
    const answers = await Promise.all(this.sources.map((source) => source.fetch(ids)));

    return ids.map((appId) => {
      const metadata: GameMetadata = { appId, sources: this.sourceNames };
      for (const answer of answers) {
        const patch = answer.get(appId);
        for (const [key, value] of Object.entries(patch ?? {})) {
          const field = key as keyof typeof patch;
          if (value !== undefined && metadata[field] === undefined) {
            Object.assign(metadata, { [field]: value });
          }
        }
      }
      return metadata;
    });
  }
}
