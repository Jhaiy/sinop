// The Mac app: a window showing the web build, served from inside the app.
const { app, BrowserWindow, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const WEB = path.join(__dirname, 'web');
// The saved data belongs to this address, so changing it would hide what the user has saved.
const ORIGIN = 'app://sinop';

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

async function serve(request) {
  const file = path.join(WEB, decodeURIComponent(new URL(request.url).pathname));
  const found = file.startsWith(WEB + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
  // Any other address is a screen, which the router draws from index.html.
  const response = await net.fetch(pathToFileURL(found ? file : path.join(WEB, 'index.html')).toString());
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (file.endsWith('.wasm')) headers.set('Content-Type', 'application/wasm');
  return new Response(response.body, { status: response.status, headers });
}

function open() {
  const window = new BrowserWindow({ width: 430, height: 900, minWidth: 360, minHeight: 640, title: 'Sinop' });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void window.loadURL(`${ORIGIN}/`);
}

// A second copy would fight the first over the database.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());
  void app.whenReady().then(() => {
    protocol.handle('app', serve);
    open();
    app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && open());
  });
  app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
}
