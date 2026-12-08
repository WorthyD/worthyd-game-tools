import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { OwnedGame } from '@steam-achievements/models';
import { PlaytimePipe } from '../playtime/playtime.pipe';

/** A game in the library: header art, name and playtime. Wrap it in a link to make it navigable. */
@Component({
  selector: 'lib-game-card',
  imports: [MatCardModule, PlaytimePipe],
  template: `
    <mat-card appearance="outlined" class="game-card">
      <img mat-card-image [src]="game().headerImageUrl" [alt]="''" loading="lazy" />
      <mat-card-header>
        <mat-card-title>{{ game().name }}</mat-card-title>
        <mat-card-subtitle>
          {{ game().playtimeMinutes | playtime }} played
          @if (game().playtimeTwoWeeksMinutes > 0) {
            · {{ game().playtimeTwoWeeksMinutes | playtime }} in the last 2 weeks
          }
        </mat-card-subtitle>
      </mat-card-header>
    </mat-card>
  `,
  styles: `
    .game-card {
      height: 100%;
    }
    img {
      aspect-ratio: 460 / 215;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GameCardComponent {
  readonly game = input.required<OwnedGame>();
}
