const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const path = require('node:path');
const os = require('node:os');

let mainWindow = null;

// Track CPU ticks between samples to compute true OS-level CPU %
let prevCpuInfo = sampleCpu();

function sampleCpu() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle;
  }
  return { idle, total, count: cpus.length, model: cpus[0]?.model?.trim() || 'CPU' };
}

function getWindowsSystemStats() {
  const curr = sampleCpu();
  const idleDiff = curr.idle - prevCpuInfo.idle;
  const totalDiff = curr.total - prevCpuInfo.total;
  const cpuLoadPct = totalDiff > 0 ? Math.max(0, Math.min(100, Math.round((1 - idleDiff / totalDiff) * 100))) : 0;
  prevCpuInfo = curr;

  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const usedMemBytes = totalMemBytes - freeMemBytes;

  const totalGb = Number((totalMemBytes / 1073741824).toFixed(1));
  const usedGb = Number((usedMemBytes / 1073741824).toFixed(1));
  const ramLoadPct = totalMemBytes > 0 ? Math.round((usedMemBytes / totalMemBytes) * 100) : 0;

  const release = os.release();
  let osLabel = `${os.type()} ${release}`;
  if (process.platform === 'win32') {
    const build = Number(release.split('.')[2] || 0);
    osLabel = build >= 22000 ? `Windows 11 (Build ${build})` : `Windows 10 (Build ${build})`;
  }

  return {
    osLabel,
    hostname: os.hostname(),
    cpuModel: curr.model,
    cpuCores: curr.count,
    cpuLoadPct,
    ramUsedGb: usedGb,
    ramTotalGb: totalGb,
    ramLoadPct,
    uptimeSec: Math.floor(os.uptime()),
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    title: 'BAGLEY // 3D Neural Core OS',
    backgroundColor: '#06070a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Allow microphone & media permissions for Gemini Live 1 WebRTC voice
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'audioCapture' || permission === 'microphone') {
      callback(true);
      return;
    }
    callback(false);
  });

  const devUrl = process.env.BAGLEY_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Open external links in default Windows browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('bagley:get-system-stats', () => getWindowsSystemStats());
ipcMain.handle('bagley:open-external', (_event, url) => {
  if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
    return shell.openExternal(url);
  }
  return undefined;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
