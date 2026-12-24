import { Pipe, PipeTransform } from '@angular/core';

/** Formats Steam playtime minutes: 45 → "45 min", 750 → "12.5 hrs". */
@Pipe({ name: 'playtime' })
export class PlaytimePipe implements PipeTransform {
  transform(minutes: number | null | undefined): string {
    if (!minutes || minutes <= 0) {
      return '0 hrs';
    }
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.round((minutes / 60) * 10) / 10;
    return `${hours.toLocaleString()} ${hours === 1 ? 'hr' : 'hrs'}`;
  }
}
