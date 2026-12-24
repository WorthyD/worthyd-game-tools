import { TestBed } from '@angular/core/testing';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';
import { LIBRARY_PREFERENCES_STORAGE_KEY, LibraryPreferencesStore } from './library-preferences.store';

const PREFIX = 'test-';
const KEY = PREFIX + LIBRARY_PREFERENCES_STORAGE_KEY;

function create() {
  TestBed.configureTestingModule({ providers: [getLocalStorageToken(PREFIX)] });
  return TestBed.inject(LibraryPreferencesStore);
}

const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

describe('LibraryPreferencesStore', () => {
  afterEach(() => localStorage.clear());

  it('starts with most played, biggest first, nothing hidden or pinned', () => {
    const store = create();
    expect([store.sort(), store.direction(), store.hide(), store.pinned()]).toEqual(['most-played', 'desc', [], []]);
  });

  it('saves every change', () => {
    const store = create();
    store.setSort('global-average');
    store.toggleDirection();
    store.setHide(['nothing-unlocked', 'completed']);
    store.togglePin(440);

    expect(saved()).toEqual({
      sort: 'global-average',
      direction: 'asc',
      hide: ['completed', 'nothing-unlocked'],
      pinned: [440]
    });
  });

  it('restores saved preferences', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ sort: 'progress', direction: 'asc', hide: ['no-achievements'], pinned: [10, 20] })
    );
    const store = create();
    expect(store.sort()).toBe('progress');
    expect(store.direction()).toBe('asc');
    expect(store.hide()).toEqual(['no-achievements']);
    expect(store.pinnedSet().has(20)).toBe(true);
  });

  it('ignores values it does not know', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ sort: 'size', direction: 'up', hide: ['old', 'completed'], pinned: 'x' })
    );
    const store = create();
    expect([store.sort(), store.direction(), store.hide(), store.pinned()]).toEqual([
      'most-played',
      'desc',
      ['completed'],
      []
    ]);
  });

  it('uses A–Z for names and biggest first otherwise when the sort changes', () => {
    const store = create();
    store.setSort('name');
    expect(store.direction()).toBe('asc');
    store.toggleDirection();
    store.setSort('name');
    expect(store.direction()).toBe('desc');
    store.setSort('recent');
    expect(store.direction()).toBe('desc');
    store.setSort('time-to-100');
    expect(store.direction()).toBe('asc');
  });

  it('unpins a pinned game', () => {
    const store = create();
    store.togglePin(1);
    store.togglePin(2);
    store.togglePin(1);
    expect(store.pinned()).toEqual([2]);
  });
});
