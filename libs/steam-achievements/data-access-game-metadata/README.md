# data-access-game-metadata

Server-side game metadata (`@steam-achievements/server/game-metadata`) for the proxy API. A
`GameMetadataService` asks each `GameMetadataSource` about a batch of Steam app ids and merges the
answers. The first source is `IgdbMetadataSource` (time to beat from IGDB, throttled by a
`@worthyd/shared/utils/rate-limiter`, default 4 requests a second). Add a source by implementing
`GameMetadataSource` and passing it to the service in `apps/steam-achievements-api/src/main.ts`.

It holds API credentials, so only `steam-achievements-api` may import it.
