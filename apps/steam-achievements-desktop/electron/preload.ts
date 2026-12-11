import { contextBridge } from 'electron';

/**
 * The only bridge between Electron and the Angular app. Add native features (notifications, tray,
 * file export) here as narrow functions; never expose ipcRenderer or Node APIs wholesale.
 */
contextBridge.exposeInMainWorld('steamAchievementsDesktop', {
  platform: process.platform
});
