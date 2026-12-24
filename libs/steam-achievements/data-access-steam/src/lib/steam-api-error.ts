import { HttpErrorResponse } from '@angular/common/http';
import { SteamApiErrorBody } from '@steam-achievements/models';

/** A message a person can read, from whatever the proxy API (or the network) failed with. */
export function describeSteamApiError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<SteamApiErrorBody> | null;
    if (body && typeof body.message === 'string') {
      return body.message;
    }
    if (error.status === 0) {
      return "Can't reach the Steam achievements server. Check your connection.";
    }
  }
  return 'Something went wrong talking to Steam.';
}
