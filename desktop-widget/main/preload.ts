import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("widgetBridge", {
  onStartRecording: (cb: () => void) => {
    ipcRenderer.on("widget:start-recording", () => cb());
  },
  onStopAndPaste: (cb: () => void) => {
    ipcRenderer.on("widget:stop-and-paste", () => cb());
  },
  onCancelRecording: (cb: () => void) => {
    ipcRenderer.on("widget:cancel-recording", () => cb());
  },
  sendFinalText: (text: string) => {
    ipcRenderer.send("widget:final-text", text);
  },
  copyText: (text: string) => {
    ipcRenderer.send("widget:copy-text", text);
  },
  getApiServerPort: (): Promise<number> => {
    return ipcRenderer.invoke("widget:api-port");
  },
  hideWidget: () => {
    ipcRenderer.send("widget:hide");
  },
  resize: (height: number) => {
    ipcRenderer.send("widget:resize", height);
  },
  hasApiKey: (): Promise<boolean> => {
    return ipcRenderer.invoke("widget:has-api-key");
  },
  saveApiKey: (key: string): Promise<boolean> => {
    return ipcRenderer.invoke("widget:save-api-key", key);
  },
  getSelectedAudioDeviceId: (): Promise<string> => {
    return ipcRenderer.invoke("widget:get-audio-device");
  },
  saveSelectedAudioDeviceId: (id: string): Promise<void> => {
    return ipcRenderer.invoke("widget:save-audio-device", id) as Promise<void>;
  },
  getAutoLaunch: (): Promise<boolean> => {
    return ipcRenderer.invoke("widget:get-auto-launch");
  },
  setAutoLaunch: (enabled: boolean): Promise<void> => {
    return ipcRenderer.invoke("widget:set-auto-launch", enabled) as Promise<void>;
  },
  getHotkey: (): Promise<string> => {
    return ipcRenderer.invoke("widget:get-hotkey");
  },
  getHotkeyOptions: (): Promise<Array<{ id: string; label: string; mode: string; warning?: string }>> => {
    return ipcRenderer.invoke("widget:get-hotkey-options");
  },
  setHotkey: (id: string): Promise<void> => {
    return ipcRenderer.invoke("widget:set-hotkey", id) as Promise<void>;
  },
  runHotkeyTest: (): Promise<{
    detected: boolean;
    hookActive: boolean;
    hotkeyId: string;
    latencyMs?: number;
    foregroundChanged?: boolean;
    reason?: "timeout" | "cancelled";
  }> => {
    return ipcRenderer.invoke("widget:run-hotkey-test");
  },
  openLog: (): Promise<string> => {
    return ipcRenderer.invoke("widget:open-log");
  },
  getSoundEnabled: (): Promise<boolean> => {
    return ipcRenderer.invoke("widget:get-sound-enabled");
  },
  setSoundEnabled: (enabled: boolean): Promise<void> => {
    return ipcRenderer.invoke("widget:set-sound-enabled", enabled) as Promise<void>;
  },
  closeApp: () => {
    ipcRenderer.send("widget:close");
  },
  getMode: (): Promise<"radiologia" | "geral" | "ia"> => {
    return ipcRenderer.invoke("widget:get-mode");
  },
  setMode: (mode: "radiologia" | "geral" | "ia"): Promise<void> => {
    return ipcRenderer.invoke("widget:set-mode", mode) as Promise<void>;
  },
  transcribeAudio: (base64Wav: string): Promise<{ text?: string; error?: string }> => {
    return ipcRenderer.invoke("widget:transcribe-audio", base64Wav);
  },
  getIaModel: (): Promise<"lite" | "pro"> => {
    return ipcRenderer.invoke("widget:get-ia-model");
  },
  setIaModel: (model: "lite" | "pro"): Promise<void> => {
    return ipcRenderer.invoke("widget:set-ia-model", model) as Promise<void>;
  },
  getIaStyle: (): Promise<"fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado"> => {
    return ipcRenderer.invoke("widget:get-ia-style");
  },
  setIaStyle: (style: "fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado"): Promise<void> => {
    return ipcRenderer.invoke("widget:set-ia-style", style) as Promise<void>;
  },
  getIaLanguage: (): Promise<"auto" | "pt" | "en" | "es"> => {
    return ipcRenderer.invoke("widget:get-ia-language");
  },
  setIaLanguage: (language: "auto" | "pt" | "en" | "es"): Promise<void> => {
    return ipcRenderer.invoke("widget:set-ia-language", language) as Promise<void>;
  },
  getIaPrompt: (style: string): Promise<{ text: string; defaultText: string; isCustomized: boolean }> => {
    return ipcRenderer.invoke("widget:get-ia-prompt", style);
  },
  setIaPrompt: (style: string, text: string): Promise<void> => {
    return ipcRenderer.invoke("widget:set-ia-prompt", style, text) as Promise<void>;
  },
  resetIaPrompt: (style: string): Promise<string> => {
    return ipcRenderer.invoke("widget:reset-ia-prompt", style);
  },
  getWidgetOpacity: (): Promise<number> => {
    return ipcRenderer.invoke("widget:get-opacity");
  },
  setWidgetOpacity: (value: number): Promise<void> => {
    return ipcRenderer.invoke("widget:set-opacity", value) as Promise<void>;
  }
});
