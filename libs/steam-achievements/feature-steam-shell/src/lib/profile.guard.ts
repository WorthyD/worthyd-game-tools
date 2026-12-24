import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SteamProfileStore } from '@steam-achievements/data-access';

/** Pages that need a Steam profile send people to the profile picker first. */
export const requireProfileGuard: CanActivateFn = () =>
  inject(SteamProfileStore).hasProfile() || inject(Router).createUrlTree(['/']);

/** Someone who already picked a profile skips the picker. */
export const skipProfileSelectGuard: CanActivateFn = () =>
  !inject(SteamProfileStore).hasProfile() || inject(Router).createUrlTree(['/library']);
