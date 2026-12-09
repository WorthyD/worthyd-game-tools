import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  untracked
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import {
  describeSteamApiError,
  GameProgressStore,
  SteamAchievementsApiService,
  SteamProfileStore
} from '@steam-achievements/data-access';
import { GameAchievement } from '@steam-achievements/models';
import { AchievementItemComponent, AchievementProgressComponent } from '@steam-achievements/ui';

export type AchievementFilter = 'all' | 'unlocked' | 'locked';

/** One game's achievements for the tracked profile, rarest first within each group. */
@Component({
  selector: 'lib-game-detail-page',
  imports: [
    AchievementItemComponent,
    AchievementProgressComponent,
    FormsModule,
    MatButtonToggleModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    RouterLink
  ],
  template: `
    <a routerLink="/library">← Back to library</a>
    @if (details.isLoading()) {
      <mat-spinner diameter="40" />
    } @else if (details.error()) {
      <p class="error">{{ errorMessage() }}</p>
    } @else if (details.value(); as game) {
      <h1>{{ game.gameName }}</h1>
      @if (game.totalCount === 0) {
        <p>This game has no achievements.</p>
      } @else {
        <lib-achievement-progress [unlocked]="game.unlockedCount" [total]="game.totalCount" />
        <mat-button-toggle-group [(ngModel)]="filter" name="filter" aria-label="Show achievements" class="filter">
          <mat-button-toggle value="all">All</mat-button-toggle>
          <mat-button-toggle value="locked">Locked ({{ game.totalCount - game.unlockedCount }})</mat-button-toggle>
          <mat-button-toggle value="unlocked">Unlocked ({{ game.unlockedCount }})</mat-button-toggle>
        </mat-button-toggle-group>
        @for (achievement of visibleAchievements(); track achievement.apiName) {
          <lib-achievement-item [achievement]="achievement" />
          <mat-divider />
        }
      }
    }
  `,
  styles: `
    .filter {
      margin: 16px 0 8px;
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GameDetailPageComponent {
  private readonly api = inject(SteamAchievementsApiService);
  private readonly profile = inject(SteamProfileStore);
  private readonly progressStore = inject(GameProgressStore);

  /** Bound from the :appId route parameter (apps enable withComponentInputBinding). */
  readonly appId = input.required({ transform: numberAttribute });
  protected readonly filter = signal<AchievementFilter>('all');

  protected readonly details = rxResource({
    params: () => {
      const steamId = this.profile.steamId();
      return steamId ? { steamId, appId: this.appId() } : undefined;
    },
    stream: ({ params }) => this.api.getGameAchievements(params.steamId, params.appId)
  });

  protected readonly errorMessage = computed(() => describeSteamApiError(this.details.error()));
  protected readonly visibleAchievements = computed(() =>
    filterAchievements(this.details.value()?.achievements ?? [], this.filter())
  );

  constructor() {
    // The full list is fresher than the library's cached progress, so keep the library in step.
    effect(() => {
      const details = this.details.value();
      if (details) {
        untracked(() => this.progressStore.recordDetails(details));
      }
    });
  }
}

/** Filters, then orders unlocked achievements before locked ones and rarest first within each. */
export function filterAchievements(achievements: GameAchievement[], filter: AchievementFilter): GameAchievement[] {
  return achievements
    .filter((a) => filter === 'all' || (filter === 'unlocked' ? a.achieved : !a.achieved))
    .sort((a, b) => Number(b.achieved) - Number(a.achieved) || (a.globalPercent ?? 100) - (b.globalPercent ?? 100));
}
