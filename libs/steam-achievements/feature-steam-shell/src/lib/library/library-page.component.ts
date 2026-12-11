import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import {
  describeSteamApiError,
  GameMetadataStore,
  GameProgressStore,
  LibraryPreferencesStore,
  SteamAchievementsApiService,
  SteamProfileStore
} from '@steam-achievements/data-access';
import {
  GameMetadata,
  GameProgress,
  LibraryHideFilter,
  LibrarySort,
  OwnedGame,
  SortDirection
} from '@steam-achievements/models';
import { GameCardComponent, LibraryStatsComponent } from '@steam-achievements/ui';
import { libraryStats } from './library-stats';

export interface LibraryFilters {
  search: string;
  hide: LibraryHideFilter[];
}

export interface LibraryOrder {
  sort: LibrarySort;
  direction: SortDirection;
  /** Pinned games go first, in the same order as the rest. */
  pinned?: ReadonlySet<number>;
}

export const LIBRARY_SORTS: { value: LibrarySort; label: string }[] = [
  { value: 'most-played', label: 'Most played' },
  { value: 'recent', label: 'Recently played' },
  { value: 'progress', label: 'Progress' },
  { value: 'global-average', label: 'Global average' },
  { value: 'time-to-beat', label: 'Time to beat' },
  { value: 'time-to-100', label: 'Time to 100%' },
  { value: 'name', label: 'Name' }
];

export const LIBRARY_HIDE_FILTERS: { value: LibraryHideFilter; label: string }[] = [
  { value: 'completed', label: 'Completed games' },
  { value: 'no-achievements', label: 'Games without achievements' },
  { value: 'nothing-unlocked', label: 'Games with nothing unlocked' }
];

/**
 * The tracked profile's games: search, sort, filter by achievement progress, and open one to see its
 * achievements. Opening the page starts the background progress crawl (GameProgressStore).
 */
@Component({
  selector: 'lib-library-page',
  imports: [
    FormsModule,
    GameCardComponent,
    LibraryStatsComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSelectModule
  ],
  template: `
    <div class="controls">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Search games</mat-label>
        <input matInput name="search" [(ngModel)]="search" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="sort">
        <mat-label>Sort by</mat-label>
        <mat-select name="sort" [value]="prefs.sort()" (selectionChange)="prefs.setSort($event.value)">
          @for (option of sorts; track option.value) {
            <mat-option [value]="option.value">{{ option.label }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <button
        mat-stroked-button
        type="button"
        class="direction"
        (click)="prefs.toggleDirection()"
        [attr.aria-label]="'Sort direction: ' + directionLabel() + '. Click to reverse.'"
      >
        <span aria-hidden="true">{{ prefs.direction() === 'asc' ? '↑' : '↓' }}</span>
        {{ directionLabel() }}
      </button>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="hide">
        <mat-label>Hide</mat-label>
        <mat-select
          name="hide"
          multiple
          placeholder="Nothing hidden"
          [value]="prefs.hide()"
          (selectionChange)="prefs.setHide($event.value)"
        >
          <mat-select-trigger>{{ hideSummary() }}</mat-select-trigger>
          @for (option of hideFilters; track option.value) {
            <mat-option [value]="option.value">{{ option.label }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>

    @if (progressStore.crawling()) {
      <div class="crawl" role="status">
        <span>Checking achievement progress… {{ progressStore.checked() }} of {{ progressStore.total() }}</span>
        <mat-progress-bar mode="determinate" [value]="progressStore.crawlPercent()" />
      </div>
    } @else if (progressStore.error(); as error) {
      <p class="error" role="status">Couldn't check every game's progress: {{ error }}</p>
    }

    @if (stats(); as stats) {
      <lib-library-stats class="stats" [stats]="stats" />
    }

    @if (games.isLoading()) {
      <mat-spinner diameter="40" />
    } @else if (games.error()) {
      <p class="error">{{ errorMessage() }}</p>
    } @else {
      <p>{{ visibleGames().length }} of {{ games.value()?.length ?? 0 }} games</p>
      <div class="grid">
        @for (game of visibleGames(); track game.appId) {
          <lib-game-card
            [game]="game"
            [progress]="progressStore.progress()[game.appId]"
            [link]="['/games', game.appId]"
            [pinned]="prefs.pinnedSet().has(game.appId)"
            [refreshing]="progressStore.refreshing().includes(game.appId)"
            [metadata]="metadataStore.metadata()[game.appId]"
            [refreshingMetadata]="metadataStore.refreshing().includes(game.appId)"
            (pinToggle)="prefs.togglePin(game.appId)"
            (refresh)="progressStore.refreshGame(game.appId)"
            (refreshMetadata)="metadataStore.refreshGame(game.appId)"
          />
        } @empty {
          <p>No games match. If you own games, check that your Steam game details are public.</p>
        }
      </div>
    }
  `,
  styles: `
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin-bottom: 8px;
    }
    .stats {
      margin-bottom: 16px;
    }
    .crawl {
      margin: 8px 0 16px;
      font-size: 0.875rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 12px;
    }
    .sort {
      width: 180px;
    }
    .hide {
      width: 240px;
    }
    .direction {
      height: 56px;
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LibraryPageComponent {
  private readonly api = inject(SteamAchievementsApiService);
  private readonly profile = inject(SteamProfileStore);
  protected readonly progressStore = inject(GameProgressStore);
  protected readonly prefs = inject(LibraryPreferencesStore);
  protected readonly metadataStore = inject(GameMetadataStore);

  protected readonly sorts = LIBRARY_SORTS;
  protected readonly hideFilters = LIBRARY_HIDE_FILTERS;
  protected readonly search = signal('');

  protected readonly games = rxResource({
    params: () => this.profile.steamId() ?? undefined,
    stream: ({ params: steamId }) => this.api.getOwnedGames(steamId)
  });

  protected readonly errorMessage = computed(() => describeSteamApiError(this.games.error()));
  protected readonly stats = computed(() => libraryStats(this.games.value() ?? [], this.progressStore.progress()));
  protected readonly visibleGames = computed(() => {
    const progress = this.progressStore.progress();
    const filters: LibraryFilters = { search: this.search(), hide: this.prefs.hide() };
    const order: LibraryOrder = {
      sort: this.prefs.sort(),
      direction: this.prefs.direction(),
      pinned: this.prefs.pinnedSet()
    };
    return sortGames(
      filterGames(this.games.value() ?? [], filters, progress),
      order,
      progress,
      this.metadataStore.metadata()
    );
  });
  protected readonly directionLabel = computed(() => sortDirectionLabel(this.prefs.sort(), this.prefs.direction()));
  protected readonly hideSummary = computed(() => {
    const hidden = this.prefs.hide();
    return hidden.length === 1
      ? (LIBRARY_HIDE_FILTERS.find((f) => f.value === hidden[0])?.label ?? '')
      : `${hidden.length} kinds of game`;
  });

  constructor() {
    // Start (or resume) the background crawl once the library has loaded.
    effect(() => {
      const steamId = this.profile.steamId();
      const games = this.games.value();
      if (steamId && games) {
        untracked(() => {
          void this.progressStore.sync(steamId, games);
          // A second background job: time to beat and other metadata, only for games not cached yet.
          void this.metadataStore.sync(games.map((g) => g.appId));
        });
      }
    });
  }
}

/** What the direction button says for a sort, e.g. "A–Z" or "Low to high". */
export function sortDirectionLabel(sort: LibrarySort, direction: SortDirection): string {
  switch (sort) {
    case 'name':
      return direction === 'asc' ? 'A–Z' : 'Z–A';
    case 'recent':
      return direction === 'asc' ? 'Oldest first' : 'Newest first';
    case 'time-to-beat':
    case 'time-to-100':
      return direction === 'asc' ? 'Shortest first' : 'Longest first';
    default:
      return direction === 'asc' ? 'Low to high' : 'High to low';
  }
}

/**
 * Applies the search and hide filters. Games whose progress isn't known yet stay visible, so the
 * list doesn't jump around while the crawl runs.
 */
export function filterGames(
  games: OwnedGame[],
  filters: LibraryFilters,
  progress: Record<number, GameProgress> = {}
): OwnedGame[] {
  const term = filters.search.trim().toLowerCase();
  const hide = new Set(filters.hide);
  return games.filter((g) => {
    const p = progress[g.appId];
    if (term && !g.name.toLowerCase().includes(term)) {
      return false;
    }
    if (!p) {
      return true;
    }
    if (hide.has('completed') && p.hasAchievements && p.unlockedCount === p.totalCount) {
      return false;
    }
    if (hide.has('nothing-unlocked') && p.hasAchievements && p.unlockedCount === 0) {
      return false;
    }
    return !(hide.has('no-achievements') && !p.hasAchievements);
  });
}

/**
 * Orders the library: pinned games first, then the rest, each in the chosen sort and direction.
 * Games with no value for the sort (never played, no achievements, no time to beat, not checked yet) go last either
 * way; ties are broken by name.
 */
export function sortGames(
  games: OwnedGame[],
  order: LibraryOrder,
  progress: Record<number, GameProgress> = {},
  metadata: Record<number, GameMetadata> = {}
): OwnedGame[] {
  const pinned = order.pinned ?? new Set<number>();
  const sign = order.direction === 'asc' ? 1 : -1;
  const keyed = games.map((game) => ({
    game,
    key: sortKey(game, order.sort, progress[game.appId], metadata[game.appId])
  }));
  keyed.sort((a, b) => {
    const pin = Number(pinned.has(b.game.appId)) - Number(pinned.has(a.game.appId));
    if (pin !== 0) {
      return pin;
    }
    if (a.key === undefined || b.key === undefined) {
      if (a.key !== b.key) {
        return a.key === undefined ? 1 : -1;
      }
    } else {
      const compared = typeof a.key === 'string' ? a.key.localeCompare(b.key as string) : a.key - (b.key as number);
      if (compared !== 0) {
        return compared * sign;
      }
    }
    return a.game.name.localeCompare(b.game.name);
  });
  return keyed.map((k) => k.game);
}

function sortKey(
  game: OwnedGame,
  sort: LibrarySort,
  p: GameProgress | undefined,
  m: GameMetadata | undefined
): number | string | undefined {
  switch (sort) {
    case 'name':
      return game.name;
    case 'most-played':
      return game.playtimeMinutes;
    case 'recent':
      return game.lastPlayedAt;
    case 'progress':
      return p?.hasAchievements ? p.unlockedCount / p.totalCount : undefined;
    case 'global-average':
      return p?.hasAchievements ? p.globalAveragePercent : undefined;
    case 'time-to-beat':
      return m?.timeToBeat?.normallySeconds;
    case 'time-to-100':
      return m?.timeToBeat?.completelySeconds;
  }
}
