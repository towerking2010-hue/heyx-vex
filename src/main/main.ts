import { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, globalShortcut, screen, desktopCapturer, session, dialog } from 'electron';
import path from 'path';
import { fork, ChildProcess } from 'child_process';
import net from 'net';
import type { DesktopAnnotation, OverlayAnnotation, OverlayPayload } from '../types/annotations';
import { executeWindowsAction, validateComputerAction, ComputerAction } from '../automation/windows-input';

let mainWindow: BrowserWindow | null = null;
let companionWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let overlayReady = false;
let overlayHasAnnotations = false;
let pendingOverlayPayload: OverlayPayload | null = null;
let tray: Tray | null = null;
let serverProcess: ChildProcess | null = null;
let isQuitting = false;
let computerControlEnabled = false;
let companionShortcut = 'Alt+Shift+V';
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
  return `${workspaceUrl()}?surface=pill`;
}

function setCompanionExpanded(expanded: boolean): void {
  if (!companionWindow || companionWindow.isDestroyed()) return;
  const display = screen.getDisplayMatching(companionWindow.getBounds());
  const workArea = display.workArea;
  const width = expanded ? 360 : 168;
  const height = expanded ? 420 : 34;
  const x = Math.round(workArea.x + (workArea.width - width) / 2);
  companionWindow.setBounds({ x, y: workArea.y + 8, width, height }, true);
}

function overlayUrl(): string {
  return `${workspaceUrl()}?surface=overlay`;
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
  const width = 168;
  const height = 34;
  companionWindow = new BrowserWindow({
    width,
    height,
    minWidth: 168,
    minHeight: 34,
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: workArea.y + 8,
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

function createOverlayWindow(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) return;
  overlayReady = false;
  overlayHasAnnotations = false;
  const bounds = screen.getPrimaryDisplay().bounds;
  overlayWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    movable: false,
    webPreferences: secureWebPreferences()
  });
  overlayWindow.setAlwaysOnTop(true, 'floating');
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void overlayWindow.loadURL(overlayUrl());
  overlayWindow.on('closed', () => { overlayWindow = null; overlayReady = false; overlayHasAnnotations = false; pendingOverlayPayload = null; });
}

function flushPendingOverlayPayload(): void {
  const target = overlayWindow;
  const payload = pendingOverlayPayload;
  if (!target || target.isDestroyed() || !overlayReady || !payload) return;
  pendingOverlayPayload = null;
  overlayHasAnnotations = payload.annotations.length > 0;
  target.webContents.send('heyvex:annotations', payload);
  if (overlayHasAnnotations) target.showInactive();
  else target.hide();
}

function dispatchOverlayPayload(payload: OverlayPayload): void {
  pendingOverlayPayload = payload;
  createOverlayWindow();
  flushPendingOverlayPayload();
}

function clearAnnotations(): void {
  const target = overlayWindow;
  if (!target || target.isDestroyed()) return;
  const display = screen.getPrimaryDisplay();
  pendingOverlayPayload = { width: display.bounds.width, height: display.bounds.height, annotations: [] };
  flushPendingOverlayPayload();
}

function normalizeAnnotations(raw: unknown, capture: NonNullable<typeof lastScreenCapture>): OverlayAnnotation[] {
  if (!Array.isArray(raw) || raw.length > 10) throw new Error('Vex can display up to 10 annotations at a time.');
  const display = screen.getPrimaryDisplay();
  const colors = new Set(['purple', 'blue', 'green', 'amber', 'red', 'white']);
  const normalized: OverlayAnnotation[] = [];
  for (const item of raw as DesktopAnnotation[]) {
    if (!item || !['circle', 'rect', 'arrow', 'text'].includes(item.kind)) throw new Error('Vex requested an unsupported annotation shape.');
    if (!Number.isFinite(item.x) || !Number.isFinite(item.y) || item.x < 0 || item.y < 0 || item.x > capture.width || item.y > capture.height) {
      throw new Error('Annotation coordinates must fall inside the latest screen snapshot.');
    }
    const width = item.width === undefined ? undefined : Number(item.width);
    const height = item.height === undefined ? undefined : Number(item.height);
    const radius = item.radius === undefined ? undefined : Number(item.radius);
    if ((item.kind === 'rect' || item.kind === 'arrow') && (!Number.isFinite(width) || !Number.isFinite(height) || !width || !height)) {
      throw new Error('Rectangle and arrow annotations require non-zero width and height.');
    }
    if (item.kind === 'rect' && (width! < 0 || height! < 0 || item.x + width! > capture.width || item.y + height! > capture.height)) {
      throw new Error('Rectangle annotations must remain inside the screen snapshot.');
    }
    if (item.kind === 'arrow' && (item.x + width! < 0 || item.x + width! > capture.width || item.y + height! < 0 || item.y + height! > capture.height)) {
      throw new Error('Arrow endpoints must remain inside the screen snapshot.');
    }
    if (item.kind === 'circle' && radius !== undefined && (!Number.isFinite(radius) || radius < 5 || radius > 400)) {
      throw new Error('Circle radius must be between 5 and 400 screenshot pixels.');
    }
    if (item.kind === 'text' && (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 80)) {
      throw new Error('Text annotations need a label of 1 to 80 characters.');
    }
    const scaleX = display.bounds.width / capture.width;
    const scaleY = display.bounds.height / capture.height;
    normalized.push({
      kind: item.kind,
      x: item.x * scaleX,
      y: item.y * scaleY,
      width: width === undefined ? undefined : width * scaleX,
      height: height === undefined ? undefined : height * scaleY,
      radius: radius === undefined ? undefined : radius * Math.min(scaleX, scaleY),
      label: typeof item.label === 'string' ? item.label.slice(0, 80) : undefined,
      color: colors.has(item.color || '') ? item.color : 'purple'
    });
  }
  return normalized;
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
  showWindow();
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
  if (action.type === 'type') return 'Type this text into the currently focused application:\\n\\n“' + action.text + '”';
  if (action.type === 'drag') {
    const drag = desktopAction as Extract<ComputerAction, { type: 'drag' }>;
    return 'Drag the ' + action.button + ' mouse button from ' + drag.fromX + ', ' + drag.fromY + ' to ' + drag.toX + ', ' + drag.toY + '?';
  }
  if (action.type === 'hotkey') return 'Press the keyboard shortcut ' + action.keys.join(' + ') + ' in the currently focused application?';
  return 'Press the ' + action.key + ' key in the currently focused application?';
}

const allowedCompanionShortcuts = new Set(['Alt+Shift+V', 'Alt+Shift+Space', 'Ctrl+Alt+V', 'Ctrl+Shift+Space', 'F8', 'F9']);

function registerCompanionShortcut(shortcut: string): boolean {
  if (!allowedCompanionShortcuts.has(shortcut)) return false;
  if (companionShortcut) globalShortcut.unregister(companionShortcut);
  const registered = globalShortcut.register(shortcut, toggleCompanion);
  if (!registered) {
    globalShortcut.register(companionShortcut || 'Alt+Shift+V', toggleCompanion);
    return false;
  }
  companionShortcut = shortcut;
  return true;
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

  ipcMain.on('heyvex:overlay-ready', event => {
    if (!overlayWindow || event.sender !== overlayWindow.webContents) return;
    overlayReady = true;
    flushPendingOverlayPayload();
  });

  ipcMain.handle('heyvex:show-annotations', (_event, rawAnnotations: unknown) => {
    const capture = lastScreenCapture;
    if (!capture || Date.now() - capture.capturedAt > 120000) throw new Error('Capture a fresh screen before asking Vex to annotate it.');
    const display = screen.getPrimaryDisplay();
    const displayWidth = Math.round(display.size.width * display.scaleFactor);
    const displayHeight = Math.round(display.size.height * display.scaleFactor);
    if (display.id !== capture.displayId || displayWidth !== capture.displayWidth || displayHeight !== capture.displayHeight) throw new Error('The primary display changed. Capture a fresh screen first.');
    const annotations = normalizeAnnotations(rawAnnotations, capture);
    if (!annotations.length) { clearAnnotations(); return { shown: false, count: 0 }; }
    createOverlayWindow();
    dispatchOverlayPayload({ width: display.bounds.width, height: display.bounds.height, annotations });
    return { shown: true, count: annotations.length };
  });
  ipcMain.on('heyvex:clear-annotations', clearAnnotations);


  ipcMain.on('heyvex:set-companion-shortcut', (_event, shortcut: unknown) => {
    if (typeof shortcut !== 'string' || !allowedCompanionShortcuts.has(shortcut)) return;
    if (!registerCompanionShortcut(shortcut)) {
      console.warn('Unable to register requested companion shortcut:', shortcut);
    }
  });
  ipcMain.on('heyvex:hide-companion', () => companionWindow?.hide());
  ipcMain.on('heyvex:companion-expanded', (_event, expanded: unknown) => {
    if (typeof expanded === 'boolean') setCompanionExpanded(expanded);
  });
  ipcMain.on('heyvex:show-workspace', showWindow);
  ipcMain.on('heyvex:toggle-companion', toggleCompanion);
  ipcMain.handle('heyvex:version', () => app.getVersion());
  ipcMain.handle('heyvex:capture-screen', async () => {
    const overlayWasVisible = Boolean(overlayWindow && overlayWindow.isVisible());
    if (overlayWasVisible) overlayWindow?.hide();
    try {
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
    } finally {
      if (overlayWasVisible && overlayHasAnnotations && overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.showInactive();
    }
  });

  ipcMain.handle('heyvex:enable-computer-control', async () => {
    if (process.platform !== 'win32') throw new Error('Computer control is currently supported on Windows only.');
    const result = await dialog.showMessageBox({
      type: 'warning',
      title: 'Enable Vex computer control?',
      message: 'Allow Vex to operate your mouse and keyboard for this session?',
      detail: 'Every computer action requires a separate approval. Vex can also draw click-through highlights, circles, arrows, and labels over your desktop. Clear annotations with Alt + Shift + O; press Alt + Shift + Escape at any time to stop computer control. Screen snapshots are sent to your selected AI provider.',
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
    clearAnnotations();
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
    const desktopAction = action.type === 'drag'
      ? { ...action, fromX: Math.round(action.fromX * scaleX), fromY: Math.round(action.fromY * scaleY), toX: Math.round(action.toX * scaleX), toY: Math.round(action.toY * scaleY) }
      : ('x' in action && 'y' in action)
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
    clearAnnotations();
    return { approved: true, action: desktopAction };
  });

  globalShortcut.register('Alt+Shift+Escape', () => {
    computerControlEnabled = false;
    clearAnnotations();
    mainWindow?.webContents.send('heyvex:computer-control-stopped');
    companionWindow?.webContents.send('heyvex:computer-control-stopped');
  });

  globalShortcut.register('Alt+Shift+O', clearAnnotations);
  if (!registerCompanionShortcut(companionShortcut)) console.warn('Unable to register the HeyVex companion shortcut.');
}

app.whenReady().then(async () => {
  try {
    if (!isDev) startServer();
    await waitForGateway();
    try {
      const response = await fetch(`http://127.0.0.1:${gatewayPort}/api/config`);
      if (response.ok) {
        const config = await response.json() as { shortcut?: string };
        if (typeof config.shortcut === 'string' && allowedCompanionShortcuts.has(config.shortcut)) companionShortcut = config.shortcut;
      }
    } catch (error) {
      console.warn('Could not load saved companion shortcut; using the default.', error);
    }
    configurePermissions();
    registerDesktopControls();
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
  overlayWindow?.close();
  overlayWindow = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !tray) app.quit();
});
