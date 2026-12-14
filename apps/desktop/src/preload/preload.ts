import { contextBridge, ipcRenderer } from "electron";
import type { SherpaApi, SherpaCommand, ViewState } from "../shared/types";

const api: SherpaApi = {
  getState: () => ipcRenderer.invoke("sherpa:state"),
  send: (cmd: SherpaCommand) => ipcRenderer.invoke("sherpa:cmd", cmd),
  onState: (cb: (s: ViewState) => void) => {
    const listener = (_e: unknown, s: ViewState) => cb(s);
    ipcRenderer.on("sherpa:state", listener);
    return () => ipcRenderer.removeListener("sherpa:state", listener);
  },
};

contextBridge.exposeInMainWorld("sherpa", api);
