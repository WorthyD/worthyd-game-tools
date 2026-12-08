import { DOCUMENT } from '@angular/common';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, watchState, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { LocalStorageService } from '@worthyd/shared/utils/local-storage';

export type ThemeMode = 'light' | 'dark';

export const THEME_MODE_STORAGE_KEY = 'theme-mode';

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export interface ThemeState {
  /** The mode the user picked with the toggle, or null to follow the OS setting. */
  override: ThemeMode | null;
  /** The OS color-scheme preference. */
  systemMode: ThemeMode;
}

const isThemeMode = (value: unknown): value is ThemeMode => value === 'light' || value === 'dark';

/**
 * Light (Stardew Day) or dark (Stardew Night) mode. Follows the OS setting until the user toggles, then keeps the
 * user's choice in local storage. The choice is applied as `html.day` / `html.night`, which the global theme in
 * feature-shell's `_stardew-theme.scss` reads; with no choice the theme's `prefers-color-scheme` query decides.
 */
export const ThemeStore = signalStore(
  { providedIn: 'root' },
  withState<ThemeState>({ override: null, systemMode: 'light' }),
  withComputed(({ override, systemMode }) => {
    const mode = computed<ThemeMode>(() => override() ?? systemMode());
    return { mode, isDark: computed(() => mode() === 'dark') };
  }),
  withMethods((store, localStorageService = inject(LocalStorageService)) => ({
    toggle(): void {
      const next: ThemeMode = store.mode() === 'dark' ? 'light' : 'dark';
      patchState(store, { override: next });
      localStorageService.setItem(THEME_MODE_STORAGE_KEY, next);
    }
  })),
  withHooks((store, localStorageService = inject(LocalStorageService), document = inject(DOCUMENT)) => {
    const view = document.defaultView;
    const query = typeof view?.matchMedia === 'function' ? view.matchMedia(DARK_SCHEME_QUERY) : null;
    const onSystemChange = (event: MediaQueryListEvent) =>
      patchState(store, { systemMode: event.matches ? 'dark' : 'light' });

    return {
      onInit() {
        const saved = localStorageService.getItem<unknown>(THEME_MODE_STORAGE_KEY);
        patchState(store, {
          override: isThemeMode(saved) ? saved : null,
          systemMode: query?.matches ? 'dark' : 'light'
        });
        query?.addEventListener('change', onSystemChange);

        watchState(store, () => {
          const root = document.documentElement;
          root.classList.toggle('day', store.override() === 'light');
          root.classList.toggle('night', store.override() === 'dark');
        });
      },
      onDestroy() {
        query?.removeEventListener('change', onSystemChange);
      }
    };
  })
);

export type ThemeStore = InstanceType<typeof ThemeStore>;
