import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { SteamPlayer } from '@steam-achievements/models';
import { LocalStorageService } from '@worthyd/shared/utils/local-storage';
import { firstValueFrom } from 'rxjs';
import { describeSteamApiError } from './steam-api-error';
import { SteamAchievementsApiService } from './steam-achievements-api.service';
import { parseSteamProfileInput } from './steam-profile-input';

export const STEAM_ID_STORAGE_KEY = 'steam-id';

interface SteamProfileState {
  steamId: string | null;
  player: SteamPlayer | null;
  loading: boolean;
  error: string | null;
}

const initialState: SteamProfileState = { steamId: null, player: null, loading: false, error: null };

/** The Steam profile being tracked. The Steam id is remembered between visits. */
export const SteamProfileStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ steamId }) => ({
    hasProfile: computed(() => steamId() !== null)
  })),
  withMethods((store, api = inject(SteamAchievementsApiService), storage = inject(LocalStorageService)) => {
    async function loadPlayer(steamId: string): Promise<boolean> {
      patchState(store, { loading: true, error: null });
      try {
        const player = await firstValueFrom(api.getPlayer(steamId));
        patchState(store, { steamId, player, loading: false });
        storage.setItem(STEAM_ID_STORAGE_KEY, steamId);
        return true;
      } catch (error) {
        patchState(store, { loading: false, error: describeSteamApiError(error) });
        return false;
      }
    }

    return {
      /** Finds a profile from a Steam id, profile URL or custom name. Resolves true on success. */
      async signIn(rawInput: string): Promise<boolean> {
        const input = parseSteamProfileInput(rawInput);
        if (!input) {
          patchState(store, { error: 'Enter a Steam id, profile URL or custom profile name.' });
          return false;
        }
        if (input.kind === 'steamId') {
          return loadPlayer(input.steamId);
        }
        patchState(store, { loading: true, error: null });
        try {
          const { steamId } = await firstValueFrom(api.resolveVanityName(input.vanity));
          return loadPlayer(steamId);
        } catch (error) {
          patchState(store, { loading: false, error: describeSteamApiError(error) });
          return false;
        }
      },
      /** Reloads the remembered profile, e.g. on app start. */
      restore(): Promise<boolean> {
        const steamId = store.steamId();
        return steamId ? loadPlayer(steamId) : Promise.resolve(false);
      },
      signOut(): void {
        storage.removeItem(STEAM_ID_STORAGE_KEY);
        patchState(store, initialState);
      }
    };
  }),
  withHooks((store, storage = inject(LocalStorageService)) => ({
    onInit() {
      const steamId = storage.getItem<string>(STEAM_ID_STORAGE_KEY);
      if (steamId) {
        patchState(store, { steamId });
      }
    }
  }))
);
