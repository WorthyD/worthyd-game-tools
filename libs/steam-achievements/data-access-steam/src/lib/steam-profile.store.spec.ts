import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SteamPlayer } from '@steam-achievements/models';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';
import { provideSteamAchievements } from './steam-achievements.config';
import { STEAM_ID_STORAGE_KEY, SteamProfileStore } from './steam-profile.store';

const STEAM_ID = '76561197960287930';
const PREFIX = 'test-';
const player: SteamPlayer = {
  steamId: STEAM_ID,
  personaName: 'Robin',
  profileUrl: 'https://steamcommunity.com/id/robin/',
  avatarUrl: 'avatar.jpg',
  isPublic: true
};

describe('SteamProfileStore', () => {
  let http: HttpTestingController;

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideSteamAchievements({ apiBaseUrl: 'https://api.test/api/' }),
        getLocalStorageToken(PREFIX)
      ]
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(SteamProfileStore);
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('resolves a custom profile name, loads the player and remembers the id', async () => {
    const store = setup();

    const signedIn = store.signIn('https://steamcommunity.com/id/robin');
    http.expectOne('https://api.test/api/players/resolve?vanity=robin').flush({ steamId: STEAM_ID });
    await Promise.resolve();
    http.expectOne(`https://api.test/api/players/${STEAM_ID}`).flush(player);

    expect(await signedIn).toBe(true);
    expect(store.player()).toEqual(player);
    expect(store.hasProfile()).toBe(true);
    expect(JSON.parse(localStorage.getItem(PREFIX + STEAM_ID_STORAGE_KEY) ?? '')).toBe(STEAM_ID);
  });

  it("shows the API's error message", async () => {
    const store = setup();

    const signedIn = store.signIn(STEAM_ID);
    http
      .expectOne(`https://api.test/api/players/${STEAM_ID}`)
      .flush({ status: 404, message: 'No Steam profile has the id.' }, { status: 404, statusText: 'Not Found' });

    expect(await signedIn).toBe(false);
    expect(store.error()).toBe('No Steam profile has the id.');
    expect(store.hasProfile()).toBe(false);
  });

  it('restores the remembered id and forgets it on sign-out', () => {
    localStorage.setItem(PREFIX + STEAM_ID_STORAGE_KEY, JSON.stringify(STEAM_ID));
    const store = setup();

    expect(store.steamId()).toBe(STEAM_ID);
    store.signOut();
    expect(store.steamId()).toBeNull();
    expect(localStorage.getItem(PREFIX + STEAM_ID_STORAGE_KEY)).toBeNull();
  });
});
