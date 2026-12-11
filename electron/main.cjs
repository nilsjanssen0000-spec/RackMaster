const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')
// Datenordner bleibt beim alten Namen, damit gespeicherte Schränke nach der Umbenennung erhalten bleiben
app.setPath('userData', path.join(app.getPath('appData'), 'RackMaster'))
function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 1000, minWidth: 1100, minHeight: 700,
    title: 'RackMASTER', backgroundColor: '#0b0c0f',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
}
app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
