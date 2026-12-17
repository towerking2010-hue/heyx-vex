import { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, globalShortcut, screen, desktopCapturer, session, dialog } from 'electron';
import path from 'path';
import { fork, ChildProcess } from 'child_process';
import net from 'net';
import { executeWindowsAction, validateComputerAction, ComputerAction } from '../automation/windows-input';

let mainWindow: BrowserWindow | null = null;
let companionWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverProcess: ChildProcess | null = null;
let isQuitting = false;
let computerControlEnabled = false;
let lastScreenCapture: { width: number; height: number; displayId: number; displayWidth: number; displayHeight: number; capturedAt: number } | null = null;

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
  const height = 620;
  companionWindow = new BrowserWindow({
    width,
    height,
    minWidth: 320,
    minHeight: 520,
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

function sendWorkspaceEvent(channel: string, value: string): void {
  showWorkspace();
  const target = mainWindow;
  if (!target) return;
  const dispatch = () => target.webContents.send(channel, value);
  if (target.webContents.isLoading()) target.webContents.once('did-finish-load', dispatch);
  else dispatch();
}

function describeComputerAction(action: ComputerAction, desktopAction: ComputerAction): string {
  if (action.type === 'move') return 'Move the mouse pointer to desktop position ' + (desktopAction as { x: number }).x + ', ' + (desktopAction as { y: number }).y + '?';
  if (action.type === 'click') return 'Move the pointer and ' + action.button + '-click at desktop position ' + (desktopAction as { x: number }).x + ', ' + (desktopAction as { y: number }).y + '?';
  if (action.type === 'scroll') return 'Scroll ' + (action.delta > 0 ? 'up' : 'down') + ' at desktop position ' + (desktopAction as { x: number }).x + ', ' + (desktopAction as { y: number }).y + '?';
  if (action.type === 'type') return 'Type this text into the currently focused application:\n\n“' + action.text + '”';
  return 'Press the ' + action.key + ' key in the currently focused application?';
}

function registerDesktopControls(): void {
  ipcMain.on('heyvex:quick-prompt', (_event, prompt: unknown) => {
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 4000) return;
    sendWorkspaceEvent('heyvex:quick-prompt', prompt.trim());
  });

  ipcMain.on('heyvex:open-conversation', (_event, id: unknown) => {
    if (typeof id !== 'string' || !id.trim() || id.length > 80) return;
    sendWorkspaceEvent('heyvex:open-conversation', id);
  });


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
    const source = sources.find(item => item.display_id === String(primaryDisplay.id));
    if (!source || source.thumbnail.isEmpty()) {
      throw new Error('HeyVex could not capture the selected display. Check your operating-system screen recording permissions.');
    }
    const imageSize = source.thumbnail.getSize();
    const displayWidth = Math.round(primaryDisplay.size.width * primaryDisplay.scaleFactor);
    const displayHeight = Math.round(primaryDisplay.size.height * primaryDisplay.scaleFactor);
    lastScreenCapture = { width: imageSize.width, height: imageSize.height, displayId: primaryDisplay.id, displayWidth, displayHeight, capturedAt: Date.now() };
    return {
      dataUrl: 'data:image/jpeg;base64,' + source.thumbnail.toJPEG(78).toString('base64'),
      displayName: source.name,
      imageWidth: imageSize.width,
      imageHeight: imageSize.height,
      displayWidth,
      displayHeight
    };
  });

  ipcMain.handle('heyvex:enable-computer-control', async () => {
    if (process.platform !== 'win32') throw new Error('Computer control is currently supported on Windows only.');
    const result = await dialog.showMessageBox({
      type: 'warning',
      title: 'Enable Vex computer control?',
      message: 'Allow Vex to operate your mouse and keyboard for this session?',
      detail: 'Every action will require a separate approval. Capture a fresh screen before asking Vex to interact with it. Press Alt + Shift + Escape at any time to stop computer control.',
      buttons: ['Enable for this session', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    });
    computerControlEnabled = result.response === 0;
    return { enabled: computerControlEnabled };
  });

  ipcMain.handle('heyvex:disable-computer-control', () => {
    computerControlEnabled = false;
    return { enabled: false };
  });

  ipcMain.handle('heyvex:computer-action', async (_event, rawAction: unknown) => {
    if (!computerControlEnabled) throw new Error('Computer control is disabled.');
    const capture = lastScreenCapture;
    if (!capture) throw new Error('Capture a screen snapshot before asking Vex to control the computer.');
    if (Date.now() - capture.capturedAt > 120000) throw new Error('The screen snapshot is more than two minutes old. Capture a fresh screen before continuing.');
    const display = screen.getPrimaryDisplay();
    const displayWidth = Math.round(display.size.width * display.scaleFactor);
    const displayHeight = Math.round(display.size.height * display.scaleFactor);
    if (display.id !== capture.displayId || displayWidth !== capture.displayWidth || displayHeight !== capture.displayHeight) {
      throw new Error('The primary display changed. Capture a fresh screen before continuing.');
    }

    const action = validateComputerAction(rawAction, { width: capture.width, height: capture.height });
    const scaleX = displayWidth / capture.width;
    const scaleY = displayHeight / capture.height;
    const desktopAction = ('x' in action && 'y' in action)
      ? { ...action, x: Math.round(action.x * scaleX), y: Math.round(action.y * scaleY) } as ComputerAction
      : action;

    const description = describeComputerAction(action, desktopAction);
    const approval = await dialog.showMessageBox({
      type: 'warning',
      title: 'Approve Vex computer action',
      message: description,
      detail: 'This action will affect the currently active desktop application. After approval, HeyVex captures a fresh screen and sends it to your selected provider so it can check the result. Approve only if this matches the task you requested.',
      buttons: ['Approve action', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    });
    if (approval.response !== 0) return { approved: false, reason: 'The user declined this action.' };
    if (!computerControlEnabled) return { approved: false, reason: 'Computer control was stopped before the action could run.' };

    await executeWindowsAction(desktopAction);
    return { approved: true, action: desktopAction };
  });

  globalShortcut.register('Alt+Shift+Escape', () => {
    computerControlEnabled = false;
    mainWindow?.webContents.send('heyvex:computer-control-stopped');
    companionWindow?.webContents.send('heyvex:computer-control-stopped');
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
  computerControlEnabled = false;
  serverProcess?.kill();
  serverProcess = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !tray) app.quit();
});
