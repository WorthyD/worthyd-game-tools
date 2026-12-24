import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  GameMetadata,
  GameProgress,
  OwnedGame,
  PlayerGameAchievements,
  ResolvedSteamId,
  SteamPlayer
} from '@steam-achievements/models';
import { Observable } from 'rxjs';
import { STEAM_ACHIEVEMENTS_CONFIG } from './steam-achievements.config';

/** HTTP client for the proxy API. The Steam API key never reaches the client. */
@Injectable({ providedIn: 'root' })
export class SteamAchievementsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(STEAM_ACHIEVEMENTS_CONFIG).apiBaseUrl;

  resolveVanityName(vanity: string): Observable<ResolvedSteamId> {
    return this.http.get<ResolvedSteamId>(`${this.baseUrl}/players/resolve`, { params: { vanity } });
  }

  getPlayer(steamId: string): Observable<SteamPlayer> {
    return this.http.get<SteamPlayer>(`${this.baseUrl}/players/${steamId}`);
  }

  getOwnedGames(steamId: string): Observable<OwnedGame[]> {
    return this.http.get<OwnedGame[]>(`${this.baseUrl}/players/${steamId}/games`);
  }

  getRecentlyPlayedGames(steamId: string): Observable<OwnedGame[]> {
    return this.http.get<OwnedGame[]>(`${this.baseUrl}/players/${steamId}/recent-games`);
  }

  getGameAchievements(steamId: string, appId: number): Observable<PlayerGameAchievements> {
    return this.http.get<PlayerGameAchievements>(`${this.baseUrl}/players/${steamId}/games/${appId}/achievements`);
  }

  /** Unlocked and total counts for one game; one cheap call, used to crawl the whole library. */
  getGameProgress(steamId: string, appId: number): Observable<GameProgress> {
    return this.http.get<GameProgress>(`${this.baseUrl}/players/${steamId}/games/${appId}/progress`);
  }

  /** Metadata (time to beat, …) for up to 100 games at once. */
  getGameMetadata(appIds: number[]): Observable<GameMetadata[]> {
    return this.http.get<GameMetadata[]>(`${this.baseUrl}/games/metadata`, { params: { appIds: appIds.join(',') } });
  }
}
