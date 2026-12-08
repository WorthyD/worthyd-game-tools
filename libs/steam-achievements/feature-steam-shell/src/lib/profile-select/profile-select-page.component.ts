import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { SteamProfileStore } from '@steam-achievements/data-access';

/** Pick the Steam profile to track by id, profile URL or custom name. */
@Component({
  selector: 'lib-profile-select-page',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h1>Track your Steam achievements</h1>
    <p>Enter your Steam id, profile URL or custom profile name. Your profile and game details must be public.</p>
    <form (ngSubmit)="submit()">
      <mat-form-field appearance="outline" class="field">
        <mat-label>Steam profile</mat-label>
        <input matInput name="profile" [(ngModel)]="profile" placeholder="steamcommunity.com/id/yourname" />
        @if (store.error(); as error) {
          <mat-hint class="error" role="alert">{{ error }}</mat-hint>
        }
      </mat-form-field>
      <button mat-flat-button type="submit" [disabled]="store.loading()">
        {{ store.loading() ? 'Looking up…' : 'Show my games' }}
      </button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: baseline;
    }
    .field {
      flex: 1 1 320px;
    }
    .error {
      color: var(--mat-sys-error);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfileSelectPageComponent {
  protected readonly store = inject(SteamProfileStore);
  private readonly router = inject(Router);
  protected readonly profile = signal('');

  protected async submit(): Promise<void> {
    if (await this.store.signIn(this.profile())) {
      await this.router.navigate(['/library']);
    }
  }
}
