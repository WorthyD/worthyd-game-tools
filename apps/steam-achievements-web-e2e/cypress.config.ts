const { nxE2EPreset } = require('@nx/cypress/plugins/cypress-preset');
const { defineConfig } = require('cypress');
module.exports = defineConfig({
  e2e: {
    ...nxE2EPreset(__filename, {
      cypressDir: 'src',
      webServerCommands: {
        default: process.env['CI']
          ? 'npx nx run steam-achievements-web:serve-static'
          : 'npx nx run steam-achievements-web:serve',
        production: 'npx nx run steam-achievements-web:serve-static'
      },
      ciWebServerCommand: 'npx nx run steam-achievements-web:serve-static',
      ciBaseUrl: 'http://localhost:4323'
    }),
    baseUrl: 'http://localhost:4323'
  }
});
