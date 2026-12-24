import { GameMetadataPatch, GameMetadataSource } from './game-metadata-source';
import { GameMetadataService } from './game-metadata.service';

const source = (name: string, answers: Record<number, GameMetadataPatch>): GameMetadataSource => ({
  name,
  fetch: jest.fn(async (ids: number[]) => new Map(ids.filter((id) => answers[id]).map((id) => [id, answers[id]])))
});

describe('GameMetadataService', () => {
  it('returns an entry for every game, naming the sources that answered', async () => {
    const service = new GameMetadataService([
      source('igdb', { 1: { igdbId: 10, timeToBeat: { normallySeconds: 3600 } } })
    ]);
    await expect(service.getMetadata([1, 2])).resolves.toEqual([
      { appId: 1, sources: ['igdb'], igdbId: 10, timeToBeat: { normallySeconds: 3600 } },
      { appId: 2, sources: ['igdb'] }
    ]);
  });

  it('lets earlier sources win and later ones fill gaps', async () => {
    const service = new GameMetadataService([
      source('a', { 1: { igdbId: 10 } }),
      source('b', { 1: { igdbId: 99, timeToBeat: { hastilySeconds: 60 } } })
    ]);
    const [metadata] = await service.getMetadata([1]);
    expect(metadata).toEqual({ appId: 1, sources: ['a', 'b'], igdbId: 10, timeToBeat: { hastilySeconds: 60 } });
  });

  it('fails the batch when a source fails', async () => {
    const failing: GameMetadataSource = { name: 'x', fetch: () => Promise.reject(new Error('down')) };
    await expect(new GameMetadataService([failing]).getMetadata([1])).rejects.toThrow('down');
  });

  it('rejects an empty, oversized or invalid batch', async () => {
    const service = new GameMetadataService([]);
    await expect(service.getMetadata([])).rejects.toMatchObject({ status: 400 });
    await expect(service.getMetadata(Array.from({ length: 101 }, (_, i) => i + 1))).rejects.toMatchObject({
      status: 400
    });
    await expect(service.getMetadata([1.5])).rejects.toMatchObject({ status: 400 });
  });
});
