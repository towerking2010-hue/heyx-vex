import { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, globalShortcut, screen, desktopCapturer, session } from 'electron';
import path from 'path';
import { fork, ChildProcess } from 'child_process';
import net from 'net';

let mainWindow: BrowserWindow | null = null;
let companionWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverProcess: ChildProcess | null = null;
let isQuitting = false;

const isDev = !app.isPackaged;
const rendererUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:3000';
const gatewayPort = Number(process.env.HEYVEX_PORT || 8080);
const secureWebPreferences = () => ({
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true
});

function getAssetPath(name: string): string {
  return path.join(app.getAppPath(), 'assets', name);
}

function workspaceUrl(): string {
  return isDev ? rendererUrl : `http://127.0.0.1:${gatewayPort}/`;
}

function companionUrl(): string {
  return `${workspaceUrl()}?surface=companion`;
}

function startServer(): void {
  const serverPath = path.join(__dirname, '../server.js');
  serverProcess = fork(serverPath, [], {
    env: { ...process.env, HEYVEX_USER_DATA: app.getPath('userData'), HEYVEX_PORT: String(gatewayPort) },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  serverProcess.stdout?.on('data', data => console.log(`[HeyVex server] ${data}`));
  serverProcess.stderr?.on('data', data => console.error(`[HeyVex server] ${data}`));
  serverProcess.on('exit', code => {
    if (!isQuitting && code !== 0) console.error(`HeyVex server exited with code ${code}`);
  });
}

function waitForGateway(): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      const socket = net.createConnection({ host: '127.0.0.1', port: gatewayPort });
      socket.once('connect', () => { socket.destroy(); resolve(); });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - started > 15000) reject(new Error('HeyVex gateway did not start within 15 seconds.'));
        else setTimeout(check, 250);
      });
    };
    check();
  });
}

function createWindow(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 760,
    minHeight: 560,
    show: false,
    title: 'HeyVex',
    webPreferences: secureWebPreferences()
  });

  void mainWindow.loadURL(workspaceUrl());
  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('close', event => {
    if (!isQuitting) { event.preventDefault(); mainWindow?.hide(); }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showWindow(): void {
  createWindow();
  mainWindow?.show();
  mainWindow?.focus();
}

function createCompanionWindow(): void {
  if (companionWindow && !companionWindow.isDestroyed()) {
    companionWindow.show();
    companionWindow.focus();
    return;
  }

  const workArea = screen.getPrimaryDisplay().workArea;
  const width = 360;
  const height = 500;
  companionWindow = new BrowserWindow({
    width,
    height,
    minWidth: 320,
    minHeight: 420,
    x: Math.max(workArea.x, workArea.x + workArea.width - width - 20),
    y: workArea.y + 40,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    movable: true,
    webPreferences: secureWebPreferences()
  });

  companionWindow.setAlwaysOnTop(true, 'floating');
  companionWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void companionWindow.loadURL(companionUrl());
  companionWindow.once('ready-to-show', () => companionWindow?.show());
  companionWindow.on('close', event => {
    if (!isQuitting) { event.preventDefault(); companionWindow?.hide(); }
  });
  companionWindow.on('closed', () => { companionWindow = null; });
}

function showCompanion(): void {
  createCompanionWindow();
  companionWindow?.show();
  companionWindow?.focus();
}

function toggleCompanion(): void {
  if (companionWindow && companionWindow.isVisible()) companionWindow.hide();
  else showCompanion();
}

function createTray(): void {
  const icon = nativeImage.createFromPath(getAssetPath('icon.png'));
  if (icon.isEmpty()) {
    console.warn('Tray icon missing; global shortcut remains available.');
    return;
  }
  tray = new Tray(icon);
  tray.setToolTip('HeyVex');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open workspace', click: showWindow },
    { label: 'Show / hide Vex', click: toggleCompanion },
    { type: 'separator' },
    { label: 'Quit HeyVex', click: () => app.quit() }
  ]));
  tray.on('click', toggleCompanion);
}

function configurePermissions(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    let trustedLocalOrigin = false;
    try {
      const requestingUrl = new URL(details.requestingUrl);
      trustedLocalOrigin = requestingUrl.hostname === '127.0.0.1' && [3000, 8080].includes(Number(requestingUrl.port));
    } catch {
      trustedLocalOrigin = false;
    }
    const isMicrophoneRequest = permission === 'media' && 'mediaTypes' in details && Boolean(details.mediaTypes?.includes('audio'));
    callback(trustedLocalOrigin && isMicrophoneRequest);
  });
}

function registerDesktopControls(): void {
  ipcMain.on('heyvex:hide-companion', () => companionWindow?.hide());
  ipcMain.on('heyvex:show-workspace', showWindow);
  ipcMain.on('heyvex:toggle-companion', toggleCompanion);
  ipcMain.handle('heyvex:version', () => app.getVersion());
  ipcMain.handle('heyvex:capture-screen', async () => {
    const primaryDisplay = screen.getPrimaryDisplay();
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1280, height: 720 }
    });
    const source = sources.find(item => item.display_id === String(primaryDisplay.id)) || sources[0];
    if (!source || source.thumbnail.isEmpty()) {
      throw new Error('HeyVex could not capture the selected display. Check your operating-system screen recording permissions.');
    }
    return { dataUrl: 'data:image/jpeg;base64,' + source.thumbnail.toJPEG(78).toString('base64'), displayName: source.name };
  });

  const registered = globalShortcut.register('Alt+Shift+V', toggleCompanion);
  if (!registered) console.warn('Unable to register Alt+Shift+V; another application may already use it.');
}

app.whenReady().then(async () => {
  try {
    if (!isDev) startServer();
    await waitForGateway();
    configurePermissions();
    registerDesktopControls();
    createWindow();
    createCompanionWindow();
    createTray();
    app.on('activate', showWindow);
  } catch (error) {
    console.error('Unable to initialize HeyVex:', error);
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  serverProcess?.kill();
  serverProcess = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !tray) app.quit();
});
