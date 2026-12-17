import { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } from 'electron';
import path from 'path';
import { fork, ChildProcess } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverProcess: ChildProcess | null = null;
let isQuitting = false;

const isDev = !app.isPackaged;
const rendererUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:3000';

function getAssetPath(name: string): string {
  return path.join(app.getAppPath(), 'assets', name);
}

function startServer(): void {
  const serverPath = path.join(__dirname, '../server.js');
  const userDataPath = app.getPath('userData');
  serverProcess = fork(serverPath, [], {
    env: { ...process.env, HEYVEX_USER_DATA: userDataPath },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  serverProcess.stdout?.on('data', data => console.log(`[HeyVex server] ${data}`));
  serverProcess.stderr?.on('data', data => console.error(`[HeyVex server] ${data}`));
  serverProcess.on('exit', (code) => {
    if (!isQuitting && code !== 0) console.error(`HeyVex server exited with code ${code}`);
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 760,
    minHeight: 560,
    show: false,
    title: 'HeyVex',
    icon: getAssetPath('icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isDev) {
    void mainWindow.loadURL(rendererUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    void mainWindow.loadFile(path.join(app.getAppPath(), 'dist/renderer/index.html'));
  }

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('close', event => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showWindow(): void {
  if (!mainWindow) createWindow();
  mainWindow?.show();
  mainWindow?.focus();
}

function createTray(): void {
  const icon = nativeImage.createFromPath(getAssetPath('icon.png'));
  if (icon.isEmpty()) {
    console.warn('Tray icon missing; continuing without a tray icon.');
    return;
  }
  tray = new Tray(icon);
  tray.setToolTip('HeyVex');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show HeyVex', click: showWindow },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
  tray.on('click', showWindow);
}

app.whenReady().then(() => {
  startServer();
  createWindow();
  createTray();
  ipcMain.handle('heyvex:version', () => app.getVersion());
  app.on('activate', showWindow);
});

app.on('before-quit', () => {
  isQuitting = true;
  serverProcess?.kill();
  serverProcess = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !tray) app.quit();
});