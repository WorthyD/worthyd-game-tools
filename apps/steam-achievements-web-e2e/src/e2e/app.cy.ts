import { getProfileInput, getSubmitButton } from '../support/app.po';

const STEAM_ID = '76561197960287930';

describe('steam-achievements-web', () => {
  beforeEach(() => {
    // Stub the proxy API so the test needs neither the API nor a Steam key.
    cy.intercept('GET', '/api/players/resolve?vanity=robin', { steamId: STEAM_ID });
    cy.intercept('GET', `/api/players/${STEAM_ID}`, {
      steamId: STEAM_ID,
      personaName: 'Robin',
      profileUrl: 'https://steamcommunity.com/id/robin/',
      avatarUrl: '',
      isPublic: true
    });
    cy.intercept('GET', `/api/players/${STEAM_ID}/games`, [
      {
        appId: 400,
        name: 'Portal',
        iconUrl: null,
        headerImageUrl: '',
        playtimeMinutes: 300,
        playtimeTwoWeeksMinutes: 0,
        hasCommunityVisibleStats: true
      }
    ]);
    cy.intercept('GET', `/api/players/${STEAM_ID}/games/400/achievements`, {
      steamId: STEAM_ID,
      appId: 400,
      gameName: 'Portal',
      unlockedCount: 1,
      totalCount: 2,
      percentComplete: 50,
      achievements: [
        { apiName: 'A', displayName: 'Lab Rat', iconUrl: '', iconGrayUrl: '', hidden: false, achieved: true },
        { apiName: 'B', displayName: 'Fratricide', iconUrl: '', iconGrayUrl: '', hidden: false, achieved: false }
      ]
    });
    cy.intercept('GET', `/api/players/${STEAM_ID}/games/400/progress`, {
      appId: 400,
      hasAchievements: true,
      unlockedCount: 1,
      totalCount: 2,
      percentComplete: 50
    });
    cy.clearLocalStorage();
  });

  it("finds a profile, lists its games and shows a game's achievements", () => {
    cy.visit('/');
    getProfileInput().type('https://steamcommunity.com/id/robin');
    getSubmitButton().click();

    cy.location('pathname').should('eq', '/library');
    cy.contains('Robin');
    cy.contains('lib-game-card', 'Portal').should('contain', '1 of 2 achievements').click();

    cy.location('pathname').should('eq', '/games/400');
    cy.contains('h1', 'Portal');
    cy.contains('1 of 2 achievements');
    cy.contains('Lab Rat');
  });
});
