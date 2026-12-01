const { contextBridge } = require("electron");

/** Tells the page it is already inside the desktop window, so the download link stays hidden. */
contextBridge.exposeInMainWorld("appShell", {
  isDesktop: true,
});
