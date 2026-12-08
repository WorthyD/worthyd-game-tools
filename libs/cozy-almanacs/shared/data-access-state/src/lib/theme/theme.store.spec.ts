import { TestBed } from '@angular/core/testing';
import { getLocalStorageToken } from '@worthyd/shared/utils/local-storage';
import { THEME_MODE_STORAGE_KEY, ThemeStore } from './theme.store';

const PREFIX = 'TEST-';

describe('ThemeStore', () => {
  let systemDark: boolean;
  let changeListener: ((event: MediaQueryListEvent) => void) | undefined;

  const createStore = () => {
    TestBed.configureTestingModule({ providers: [getLocalStorageToken(PREFIX)] });
    return TestBed.inject(ThemeStore);
  };

  beforeEach(() => {
    systemDark = false;
    changeListener = undefined;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: jest.fn((query: string) => ({
        matches: systemDark,
        media: query,
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
          changeListener = listener;
        },
        removeEventListener: jest.fn()
      }))
    });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('day', 'night');
  });

  it('follows a light OS setting by default and adds no override class', () => {
    const store = createStore();
    TestBed.tick();

    expect(store.mode()).toBe('light');
    expect(store.isDark()).toBe(false);
    expect(document.documentElement.classList.contains('day')).toBe(false);
    expect(document.documentElement.classList.contains('night')).toBe(false);
  });

  it('follows a dark OS setting by default', () => {
    systemDark = true;
    const store = createStore();

    expect(store.mode()).toBe('dark');
    expect(store.isDark()).toBe(true);
  });

  it('tracks OS setting changes while the user has not picked a mode', () => {
    const store = createStore();

    changeListener?.({ matches: true } as MediaQueryListEvent);

    expect(store.mode()).toBe('dark');
  });

  it('prefers a saved choice over the OS setting', () => {
    systemDark = true;
    localStorage.setItem(`${PREFIX}${THEME_MODE_STORAGE_KEY}`, JSON.stringify('light'));
    const store = createStore();
    TestBed.tick();

    expect(store.mode()).toBe('light');
    expect(document.documentElement.classList.contains('day')).toBe(true);
  });

  it('ignores an unknown saved value', () => {
    localStorage.setItem(`${PREFIX}${THEME_MODE_STORAGE_KEY}`, JSON.stringify('sepia'));
    const store = createStore();

    expect(store.override()).toBeNull();
    expect(store.mode()).toBe('light');
  });

  it('toggles to the other mode, saves it and applies it to the page', () => {
    const store = createStore();

    store.toggle();
    TestBed.tick();

    expect(store.mode()).toBe('dark');
    expect(localStorage.getItem(`${PREFIX}${THEME_MODE_STORAGE_KEY}`)).toBe(JSON.stringify('dark'));
    expect(document.documentElement.classList.contains('night')).toBe(true);
    expect(document.documentElement.classList.contains('day')).toBe(false);

    changeListener?.({ matches: false } as MediaQueryListEvent);
    store.toggle();
    TestBed.tick();

    expect(store.mode()).toBe('light');
    expect(document.documentElement.classList.contains('day')).toBe(true);
    expect(document.documentElement.classList.contains('night')).toBe(false);
  });
});
