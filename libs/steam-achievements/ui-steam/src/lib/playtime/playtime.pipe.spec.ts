import { PlaytimePipe } from './playtime.pipe';

describe('PlaytimePipe', () => {
  const pipe = new PlaytimePipe();

  it.each([
    [0, '0 hrs'],
    [undefined, '0 hrs'],
    [45, '45 min'],
    [60, '1 hr'],
    [750, '12.5 hrs']
  ])('formats %s minutes as %s', (minutes, expected) => {
    expect(pipe.transform(minutes)).toBe(expected);
  });
});
