const path = require("path");
const { app, BrowserWindow } = require("electron");

const port = Number(process.env.PORT ?? 8787);

process.env.ELECTRON = "true";
process.env.SONIOX_DIST_DIR = path.join(__dirname, "..", "dist");

require(path.join(__dirname, "..", "server-dist", "index.cjs"));

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  win.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(() => {
  setTimeout(createWindow, 400);
});

app.on("window-all-closed", () => {
  app.quit();
});
