import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';

/** Set by the serve-electron target to load the Angular dev server instead of the built files. */
const devServerUrl = process.env['ELECTRON_START_URL'];

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Steam Achievement Tracker',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Open external links (e.g. Steam store pages) in the system browser, never in the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    // The Angular build of this project sits beside this bundle in dist/apps.
    void window.loadFile(join(__dirname, '..', 'steam-achievements-desktop', 'browser', 'index.html'));
  }
}

void app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
