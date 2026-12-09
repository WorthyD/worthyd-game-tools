import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import {
  describeSteamApiError,
  GameProgressStore,
  SteamAchievementsApiService,
  SteamProfileStore
} from '@steam-achievements/data-access';
import { GameProgress, OwnedGame } from '@steam-achievements/models';
import { GameCardComponent, LibraryStatsComponent } from '@steam-achievements/ui';
import { libraryStats } from './library-stats';

export type LibrarySort = 'most-played' | 'recent' | 'name' | 'progress';

export interface LibraryFilters {
  search: string;
  hideCompleted: boolean;
  hideWithoutAchievements: boolean;
}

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
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    RouterLink
  ],
  template: `
    <div class="controls">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Search games</mat-label>
        <input matInput name="search" [(ngModel)]="search" />
      </mat-form-field>
      <mat-button-toggle-group [(ngModel)]="sort" name="sort" aria-label="Sort games">
        <mat-button-toggle value="most-played">Most played</mat-button-toggle>
        <mat-button-toggle value="recent">Recent</mat-button-toggle>
        <mat-button-toggle value="progress">Progress</mat-button-toggle>
        <mat-button-toggle value="name">A–Z</mat-button-toggle>
      </mat-button-toggle-group>
      <mat-checkbox [(ngModel)]="hideCompleted" name="hideCompleted">Hide completed</mat-checkbox>
      <mat-checkbox [(ngModel)]="hideWithoutAchievements" name="hideWithoutAchievements">
        Hide games without achievements
      </mat-checkbox>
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
          <a [routerLink]="['/games', game.appId]" class="game-link">
            <lib-game-card [game]="game" [progress]="progressStore.progress()[game.appId]" />
          </a>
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
    .game-link {
      color: inherit;
      text-decoration: none;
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

  protected readonly search = signal('');
  protected readonly sort = signal<LibrarySort>('most-played');
  protected readonly hideCompleted = signal(false);
  protected readonly hideWithoutAchievements = signal(false);

  protected readonly games = rxResource({
    params: () => this.profile.steamId() ?? undefined,
    stream: ({ params: steamId }) => this.api.getOwnedGames(steamId)
  });

  protected readonly errorMessage = computed(() => describeSteamApiError(this.games.error()));
  protected readonly stats = computed(() => libraryStats(this.games.value() ?? [], this.progressStore.progress()));
  protected readonly visibleGames = computed(() => {
    const progress = this.progressStore.progress();
    const filters: LibraryFilters = {
      search: this.search(),
      hideCompleted: this.hideCompleted(),
      hideWithoutAchievements: this.hideWithoutAchievements()
    };
    return sortGames(filterGames(this.games.value() ?? [], filters, progress), this.sort(), progress);
  });

  constructor() {
    // Start (or resume) the background crawl once the library has loaded.
    effect(() => {
      const steamId = this.profile.steamId();
      const games = this.games.value();
      if (steamId && games) {
        untracked(() => void this.progressStore.sync(steamId, games));
      }
    });
  }
}

/**
 * Applies the search and progress filters. Games whose progress isn't known yet stay visible, so
 * the list doesn't jump around while the crawl runs.
 */
export function filterGames(
  games: OwnedGame[],
  filters: LibraryFilters,
  progress: Record<number, GameProgress> = {}
): OwnedGame[] {
  const term = filters.search.trim().toLowerCase();
  return games.filter((g) => {
    const p = progress[g.appId];
    if (term && !g.name.toLowerCase().includes(term)) {
      return false;
    }
    if (filters.hideCompleted && p?.hasAchievements && p.unlockedCount === p.totalCount) {
      return false;
    }
    return !(filters.hideWithoutAchievements && p && !p.hasAchievements);
  });
}

export function sortGames(
  games: OwnedGame[],
  sort: LibrarySort,
  progress: Record<number, GameProgress> = {}
): OwnedGame[] {
  const sorted = [...games];
  switch (sort) {
    case 'name':
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case 'recent':
      return sorted.sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));
    case 'most-played':
      return sorted.sort((a, b) => b.playtimeMinutes - a.playtimeMinutes);
    case 'progress':
      // Most complete first; games without achievements, then unchecked games, go last.
      return sorted.sort((a, b) => progressRank(progress[b.appId]) - progressRank(progress[a.appId]));
  }
}

function progressRank(p: GameProgress | undefined): number {
  if (!p) {
    return -2;
  }
  return p.hasAchievements ? p.unlockedCount / p.totalCount : -1;
}
