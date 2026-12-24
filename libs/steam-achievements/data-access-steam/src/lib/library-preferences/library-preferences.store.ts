import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { LibraryHideFilter, LibraryPreferences, LibrarySort, SortDirection } from '@steam-achievements/models';
import { LocalStorageService } from '@worthyd/shared/utils/local-storage';

export const LIBRARY_PREFERENCES_STORAGE_KEY = 'library-preferences';

const SORTS: LibrarySort[] = [
  'most-played',
  'recent',
  'progress',
  'global-average',
  'time-to-beat',
  'time-to-100',
  'name'
];
const HIDE_FILTERS: LibraryHideFilter[] = ['completed', 'no-achievements', 'nothing-unlocked'];

/** The direction a sort starts in: A–Z for names, shortest first for times, biggest first otherwise. */
export function defaultSortDirection(sort: LibrarySort): SortDirection {
  return sort === 'name' || sort === 'time-to-beat' || sort === 'time-to-100' ? 'asc' : 'desc';
}

const defaults: LibraryPreferences = { sort: 'most-played', direction: 'desc', hide: [], pinned: [] };

/**
 * The library's sort, direction, hide filters and pinned games, saved to localStorage on every
 * change. Anything unreadable in storage (an old or hand-edited value) falls back to the default.
 */
export const LibraryPreferencesStore = signalStore(
  { providedIn: 'root' },
  withState(defaults),
  withComputed(({ pinned }) => ({
    pinnedSet: computed(() => new Set(pinned()))
  })),
  withMethods((store, storage = inject(LocalStorageService)) => {
    function update(changes: Partial<LibraryPreferences>): void {
      patchState(store, changes);
      const { sort, direction, hide, pinned } = store;
      storage.setItem(LIBRARY_PREFERENCES_STORAGE_KEY, {
        sort: sort(),
        direction: direction(),
        hide: hide(),
        pinned: pinned()
      } satisfies LibraryPreferences);
    }

    return {
      /** Picks a sort; choosing a different one resets the direction to that sort's natural order. */
      setSort(sort: LibrarySort): void {
        update(sort === store.sort() ? { sort } : { sort, direction: defaultSortDirection(sort) });
      },
      setDirection(direction: SortDirection): void {
        update({ direction });
      },
      toggleDirection(): void {
        update({ direction: store.direction() === 'asc' ? 'desc' : 'asc' });
      },
      setHide(hide: LibraryHideFilter[]): void {
        update({ hide: HIDE_FILTERS.filter((f) => hide.includes(f)) });
      },
      togglePin(appId: number): void {
        const pinned = store.pinned();
        update({ pinned: pinned.includes(appId) ? pinned.filter((id) => id !== appId) : [...pinned, appId] });
      },
      /** Reads saved preferences (done on creation). */
      restore(): void {
        const saved = storage.getItem<Partial<LibraryPreferences>>(LIBRARY_PREFERENCES_STORAGE_KEY);
        if (!saved || typeof saved !== 'object') {
          return;
        }
        patchState(store, {
          sort: saved.sort && SORTS.includes(saved.sort) ? saved.sort : defaults.sort,
          direction: saved.direction === 'asc' || saved.direction === 'desc' ? saved.direction : defaults.direction,
          hide: Array.isArray(saved.hide) ? HIDE_FILTERS.filter((f) => saved.hide?.includes(f)) : [],
          pinned: Array.isArray(saved.pinned) ? saved.pinned.filter((id) => Number.isInteger(id)) : []
        });
      }
    };
  }),
  withHooks({
    onInit(store) {
      store.restore();
    }
  })
);
