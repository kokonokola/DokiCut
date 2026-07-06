const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dokiCueAPI", {
  openAudioFiles: () => ipcRenderer.invoke("dialog:open-audio-files"),
  checkFfprobe: () => ipcRenderer.invoke("checkFfprobe"),
  getAudioDuration: (filePath) => ipcRenderer.invoke("getAudioDuration", filePath),
  saveProject: (projectData) => ipcRenderer.invoke("project:save", projectData),
  openProject: () => ipcRenderer.invoke("project:open"),
  exportPlaylist: (playlistText) => ipcRenderer.invoke("playlist:export", playlistText)
});
