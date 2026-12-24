import { parseSteamProfileInput } from './steam-profile-input';

describe('parseSteamProfileInput', () => {
  it.each([
    ['76561197960287930', { kind: 'steamId', steamId: '76561197960287930' }],
    ['https://steamcommunity.com/profiles/76561197960287930/', { kind: 'steamId', steamId: '76561197960287930' }],
    ['https://steamcommunity.com/id/gabelogannewell/', { kind: 'vanity', vanity: 'gabelogannewell' }],
    ['steamcommunity.com/id/robin?tab=games', { kind: 'vanity', vanity: 'robin' }],
    ['  robin  ', { kind: 'vanity', vanity: 'robin' }]
  ])('reads %s', (raw, expected) => {
    expect(parseSteamProfileInput(raw)).toEqual(expected);
  });

  it('ignores blank input', () => {
    expect(parseSteamProfileInput('   ')).toBeUndefined();
  });
});
