import { app, BrowserWindow, Tray, Menu, ipcMain } from 'electron';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const isDev = !app.isPackaged;

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverProcess: ReturnType<typeof exec> | null = null;

// Create system tray icon
function createTray() {
  const iconPath = path.join(__dirname, '../../assets/vex-icon.png');
  tray = new Tray(iconPath);

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show HeyVex', click: () => restoreWindow() },
    { type: 'separator' },
    { label: 'Open Dashboard', click: () => openDashboard() },
    { label: 'Quit', click: () => app.quit() }
  ]);

  tray.setContextMenu(contextMenu);
  tray.setToolTip('Hey Vex - AI API Key Rotation Proxy');

  tray.on('click', () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else {
      restoreWindow();
    }
  });
}

// Restore main window
function restoreWindow() {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.setAlwaysOnTop(true);
    setTimeout(() => {
      mainWindow?.setAlwaysOnTop(false);
    }, 500);
  }
}

// Open dashboard
function openDashboard() {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.webContents?.navigate('http://localhost:3000');
  } else {
    require('electron').shell.openExternal('http://localhost:3000');
  }
}

// Start backend server
async function startServer() {
  const serverPath = isDev
    ? path.join(__dirname, '../../src/server.ts')
    : path.join(app.getAppPath(), 'dist/server.js');

  return new Promise<void>((resolve, reject) => {
    serverProcess = exec(`node "${serverPath}"`, (error) => {
      if (error) {
        console.error('Server error:', error);
        reject(error);
      }
    });
    serverProcess.stdout?.on('data', (data) => console.log(data.toString()));
    serverProcess.stderr?.on('data', (data) => console.error(data.toString()));
    setTimeout(resolve, 2000);
  });
}

// Stop backend server
function stopServer() {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
}

// Create main window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      webSecurity: true,
      nodeIntegration: false,
      contextIsolation: true,
      disableBlinkFeatures: 'Auxclick'
    },
    icon: path.join(__dirname, '../../assets/vex-icon.png'),
    title: 'HeyVex - AI API Key Rotation Proxy'
  });

  // Load development or production
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents?.openDevTools({ mode: 'none' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App event handlers
function setupIPC() {
  ipcMain.handle('get-app-version', () => app.getVersion());
  ipcMain.handle('get-app-path', () => app.getAppPath());
  ipcMain.on('minimize', () => mainWindow?.minimize());
  ipcMain.on('maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
}

// App lifecycle
app.whenReady().then(async () => {
  try {
    await startServer();
    createWindow();
    createTray();
    setupIPC();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    console.error('Failed to start app:', error);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopServer();
});