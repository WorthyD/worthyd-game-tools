import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { describeSteamApiError, SteamAchievementsApiService, SteamProfileStore } from '@steam-achievements/data-access';
import { OwnedGame } from '@steam-achievements/models';
import { GameCardComponent } from '@steam-achievements/ui';

export type LibrarySort = 'most-played' | 'recent' | 'name';

/** The tracked profile's games: search, sort and open one to see its achievements. */
@Component({
  selector: 'lib-library-page',
  imports: [
    FormsModule,
    GameCardComponent,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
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
        <mat-button-toggle value="name">A–Z</mat-button-toggle>
      </mat-button-toggle-group>
    </div>

    @if (games.isLoading()) {
      <mat-spinner diameter="40" />
    } @else if (games.error()) {
      <p class="error">{{ errorMessage() }}</p>
    } @else {
      <p>{{ visibleGames().length }} of {{ games.value()?.length ?? 0 }} games</p>
      <div class="grid">
        @for (game of visibleGames(); track game.appId) {
          <a [routerLink]="['/games', game.appId]" class="game-link">
            <lib-game-card [game]="game" />
          </a>
        } @empty {
          <p>No games found. If you own games, check that your Steam game details are public.</p>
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

  protected readonly search = signal('');
  protected readonly sort = signal<LibrarySort>('most-played');

  protected readonly games = rxResource({
    params: () => this.profile.steamId() ?? undefined,
    stream: ({ params: steamId }) => this.api.getOwnedGames(steamId)
  });

  protected readonly errorMessage = computed(() => describeSteamApiError(this.games.error()));
  protected readonly visibleGames = computed(() =>
    sortGames(filterGames(this.games.value() ?? [], this.search()), this.sort())
  );
}

export function filterGames(games: OwnedGame[], search: string): OwnedGame[] {
  const term = search.trim().toLowerCase();
  return term ? games.filter((g) => g.name.toLowerCase().includes(term)) : games;
}

export function sortGames(games: OwnedGame[], sort: LibrarySort): OwnedGame[] {
  const sorted = [...games];
  switch (sort) {
    case 'name':
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case 'recent':
      return sorted.sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));
    case 'most-played':
      return sorted.sort((a, b) => b.playtimeMinutes - a.playtimeMinutes);
  }
}
