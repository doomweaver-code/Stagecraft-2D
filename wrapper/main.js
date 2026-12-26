const { app, BrowserWindow } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
function create() {
  const win = new BrowserWindow({
    width: 1280, height: 800, fullscreen: true, autoHideMenuBar: true,
    backgroundColor: '#000000', title: app.getName(),
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  win.setMenu(null);
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (i.control && i.key.toLowerCase() === 'q') app.quit();
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
