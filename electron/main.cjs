const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { autoUpdater } = require('electron-updater');

let mainWindow = null;
let serverProc = null;
let serverUrl = '';
let updateState = {
  status: 'idle',
  version: app.getVersion(),
  availableVersion: null,
  progress: 0,
  message: '',
};

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendUpdateState(patch) {
  updateState = { ...updateState, ...patch };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop:update-status', updateState);
  }
}

function startEmbeddedServer() {
  return new Promise((resolve, reject) => {
    const appRoot = app.getAppPath();
    // Unpacked files are located next to app.asar when packaged
    const unpackedRoot = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked')
      : appRoot;
    const serverEntry = fs.existsSync(path.join(unpackedRoot, 'server', 'index.mjs'))
      ? path.join(unpackedRoot, 'server', 'index.mjs')
      : path.join(appRoot, 'server', 'index.mjs');
    const distDir = path.join(appRoot, 'dist');
    const dataDir = path.join(app.getPath('userData'), 'data');

    fs.mkdirSync(dataDir, { recursive: true });

    const child = spawn(process.execPath, [serverEntry, '--prod'], {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        NODE_ENV: 'production',
        PORT: '0',
        ONTORAGE_DATA_DIR: dataDir,
        ONTORAGE_DIST_DIR: distDir,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    serverProc = child;
    let resolved = false;
    let stderrBuf = '';

    const timer = setTimeout(() => {
      if (!resolved) reject(new Error(`Server startup timeout. ${stderrBuf.slice(0, 240)}`));
    }, 15000);

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      const match = text.match(/listening on (http:\/\/127\.0\.0\.1:\d+)/);
      if (match && !resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve(match[1]);
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    child.on('exit', (code) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        reject(new Error(`Embedded server exited with code ${code}. ${stderrBuf.slice(0, 300)}`));
      }
    });
  });
}

function stopEmbeddedServer() {
  if (serverProc && !serverProc.killed) {
    try {
      serverProc.kill();
    } catch {
      // ignore
    }
    serverProc = null;
  }
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateState({ status: 'checking', message: 'Checking GitHub Releases…' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateState({
      status: 'downloading',
      availableVersion: info.version,
      progress: 0,
      message: `Downloading v${info.version}…`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateState({
      status: 'up-to-date',
      availableVersion: null,
      progress: 0,
      message: `You're on the latest version (v${app.getVersion()}).`,
    });
  });

  autoUpdater.on('download-progress', (p) => {
    sendUpdateState({
      status: 'downloading',
      progress: Math.round(p.percent || 0),
      message: `Downloading update… ${Math.round(p.percent || 0)}%`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateState({
      status: 'ready',
      availableVersion: info.version,
      progress: 100,
      message: `Update v${info.version} is ready to install.`,
    });
  });

  autoUpdater.on('error', (err) => {
    sendUpdateState({
      status: 'error',
      message: err?.message ? String(err.message).slice(0, 140) : 'Update check failed.',
    });
  });

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }, 5000);
    setInterval(() => {
      autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }, 6 * 60 * 60 * 1000);
  }
}

function createWindow(url) {
  const iconPath = path.join(app.getAppPath(), 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    title: 'Ontorage',
    backgroundColor: '#151518',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(targetUrl);
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });

  // Intercept Alt+Space before Windows opens the native system window menu
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      input.alt &&
      !input.control &&
      !input.meta &&
      (input.code === 'Space' || input.key === ' ')
    ) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('desktop:toggle-ont-ai');
      }
    }
  });

  mainWindow.loadURL(url);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('desktop:get-info', () => ({
  isDesktop: true,
  isPackaged: app.isPackaged,
  version: app.getVersion(),
  dataDir: path.join(app.getPath('userData'), 'data'),
  updateState,
}));

ipcMain.handle('desktop:check-updates', async () => {
  if (!app.isPackaged) {
    sendUpdateState({
      status: 'up-to-date',
      message: 'Running in dev mode — OTA updates run on installed releases.',
    });
    return updateState;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    sendUpdateState({ status: 'error', message: err?.message || 'Update check failed' });
  }
  return updateState;
});

ipcMain.handle('desktop:install-update', () => {
  if (updateState.status === 'ready') {
    stopEmbeddedServer();
    autoUpdater.quitAndInstall(false, true);
  }
});

app.whenReady().then(async () => {
  try {
    serverUrl = await startEmbeddedServer();
    createWindow(serverUrl);
    setupAutoUpdater();
  } catch (err) {
    const fallback = new BrowserWindow({ width: 640, height: 340, backgroundColor: '#151518' });
    fallback.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        `<body style="font-family:sans-serif;background:#151518;color:#eee;padding:32px"><h2>Ontorage failed to start</h2><pre style="white-space:pre-wrap;color:#f87171">${String(
          err?.message || err
        )}</pre></body>`
      )}`
    );
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverUrl) {
      createWindow(serverUrl);
    }
  });
});

app.on('before-quit', stopEmbeddedServer);
app.on('window-all-closed', () => {
  stopEmbeddedServer();
  if (process.platform !== 'darwin') app.quit();
});
