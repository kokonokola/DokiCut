const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { execFile } = require("child_process");

const PREFERRED_FFPROBE_PATH = "/opt/homebrew/bin/ffprobe";

function getIndexPath() {
  const uppercasePath = path.join(__dirname, "index.HTML");
  const lowercasePath = path.join(__dirname, "index.html");

  return fs.existsSync(uppercasePath) ? uppercasePath : lowercasePath;
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1450,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#181a1f",
    title: "DokiCue",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(getIndexPath());
}

ipcMain.handle("dialog:open-audio-files", async () => {
  const result = await dialog.showOpenDialog({
    title: "选择音频文件",
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "Audio Files",
        extensions: ["mp3", "wav", "m4a", "flac", "aac", "ogg"]
      }
    ]
  });

  if (result.canceled) {
    return [];
  }

  return result.filePaths.map((filePath) => {
    const parsed = path.parse(filePath);

    return {
      filePath,
      title: parsed.name,
      ext: parsed.ext.replace(".", "").toUpperCase()
    };
  });
});

ipcMain.handle("checkFfprobe", async () => {
  return new Promise((resolve) => {
    const ffprobePath = process.env.FFPROBE_PATH || "ffprobe";

    execFile(ffprobePath, ["-version"], { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        resolve({
          ok: false,
          error: stderr || error.message
        });
        return;
      }

      resolve({
        ok: true,
        version: String(stdout).split(/\r?\n/).slice(0, 4).join("\n")
      });
    });
  });
});

function readAudioDurationWithFfprobe(ffprobePath, filePath) {
  return new Promise((resolve) => {
    const args = [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath
    ];

    execFile(ffprobePath, args, { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        resolve({
          ok: false,
          error: stderr || error.message,
          code: error.code
        });
        return;
      }

      const duration = Number.parseFloat(String(stdout).trim());

      if (!Number.isFinite(duration)) {
        resolve({
          ok: false,
          error: "ffprobe did not return a valid duration."
        });
        return;
      }

      resolve({
        ok: true,
        duration
      });
    });
  });
}

function shouldFallbackToPathFfprobe(result) {
  return result?.code === "ENOENT" || result?.code === "EACCES";
}

function toPublicAudioDurationResult(result) {
  if (result?.ok) {
    return {
      ok: true,
      duration: result.duration
    };
  }

  return {
    ok: false,
    error: result?.error || "Unable to read audio duration."
  };
}

ipcMain.handle("getAudioDuration", async (_event, filePath) => {
  if (!filePath || typeof filePath !== "string") {
    return {
      ok: false,
      error: "Missing audio file path."
    };
  }

  const preferredResult = await readAudioDurationWithFfprobe(PREFERRED_FFPROBE_PATH, filePath);

  if (preferredResult.ok || !shouldFallbackToPathFfprobe(preferredResult)) {
    return toPublicAudioDurationResult(preferredResult);
  }

  const fallbackResult = await readAudioDurationWithFfprobe("ffprobe", filePath);

  return toPublicAudioDurationResult(fallbackResult);
});

ipcMain.handle("project:save", async (_event, projectData) => {
  const result = await dialog.showSaveDialog({
    title: "保存工程",
    defaultPath: "Untitled.dokicue",
    filters: [
      {
        name: "DokiCue Project",
        extensions: ["dokicue"]
      }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const filePath = path.extname(result.filePath) ? result.filePath : `${result.filePath}.dokicue`;
  const json = JSON.stringify(projectData, null, 2);

  await fs.promises.writeFile(filePath, json, "utf8");

  return {
    canceled: false,
    filePath
  };
});

ipcMain.handle("project:open", async () => {
  const result = await dialog.showOpenDialog({
    title: "打开工程",
    properties: ["openFile"],
    filters: [
      {
        name: "DokiCue Project",
        extensions: ["dokicue", "json"]
      }
    ]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  const json = await fs.promises.readFile(filePath, "utf8");
  const projectData = JSON.parse(json);

  return {
    canceled: false,
    filePath,
    projectData
  };
});

ipcMain.handle("playlist:export", async (_event, playlistText) => {
  const result = await dialog.showSaveDialog({
    title: "导出歌单",
    defaultPath: "DokiCue-歌单.txt",
    filters: [
      {
        name: "Text / Markdown",
        extensions: ["txt", "md"]
      }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const filePath = path.extname(result.filePath) ? result.filePath : `${result.filePath}.txt`;

  await fs.promises.writeFile(filePath, playlistText, "utf8");

  return {
    canceled: false,
    filePath
  };
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
