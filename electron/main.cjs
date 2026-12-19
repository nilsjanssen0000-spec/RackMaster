const { app, BrowserWindow, shell, session } = require('electron')
const path = require('node:path')
// Datenordner bleibt beim alten Namen, damit gespeicherte Schränke nach der Umbenennung erhalten bleiben
app.setPath('userData', path.join(app.getPath('appData'), 'RackMaster'))

/** Nur Web- und Mail-Links im Standardbrowser öffnen, nie file:, javascript: o. Ä. */
function openExternalSafe(url) {
  try {
    const { protocol } = new URL(url)
    if (protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:') shell.openExternal(url)
  } catch {
    // ungültige Adresse: ignorieren
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 1000, minWidth: 1100, minHeight: 700,
    title: 'RackMASTER', backgroundColor: '#0b0c0f',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true },
  })
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' } })
  // Das Fenster zeigt nur die App selbst; Links nach außen gehen in den Browser
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); openExternalSafe(url) }
  })
}

app.whenReady().then(() => {
  // Kamera, Mikrofon, Standort usw. braucht RackMASTER nicht
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (e) => e.preventDefault())
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
