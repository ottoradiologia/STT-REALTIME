import ReactDOM from "react-dom/client";
import { SonioxProvider } from "@soniox/react";
import { WidgetApp } from "./WidgetApp";
import "./widget.css";

declare global {
  interface Window {
    widgetBridge: {
      onStartRecording: (cb: () => void) => void;
      onStopAndPaste: (cb: () => void) => void;
      onCancelRecording: (cb: () => void) => void;
      sendFinalText: (text: string) => void;
      copyText: (text: string) => void;
      getApiServerPort: () => Promise<number>;
      hideWidget: () => void;
      resize: (height: number) => void;
      hasApiKey: () => Promise<boolean>;
      saveApiKey: (key: string) => Promise<boolean>;
      getSelectedAudioDeviceId: () => Promise<string>;
      saveSelectedAudioDeviceId: (id: string) => Promise<void>;
      getAutoLaunch: () => Promise<boolean>;
      setAutoLaunch: (enabled: boolean) => Promise<void>;
      getHotkey: () => Promise<string>;
      getHotkeyOptions: () => Promise<Array<{ id: string; label: string; mode: string; warning?: string }>>;
      setHotkey: (id: string) => Promise<void>;
      runHotkeyTest: () => Promise<{
        detected: boolean;
        hookActive: boolean;
        hotkeyId: string;
        latencyMs?: number;
        foregroundChanged?: boolean;
        reason?: "timeout" | "cancelled";
      }>;
      openLog: () => Promise<string>;
      getSoundEnabled: () => Promise<boolean>;
      setSoundEnabled: (enabled: boolean) => Promise<void>;
      closeApp: () => void;
      getMode: () => Promise<"radiologia" | "geral" | "ia">;
      setMode: (mode: "radiologia" | "geral" | "ia") => Promise<void>;
      transcribeAudio: (base64Wav: string) => Promise<{ text?: string; error?: string }>;
      getIaModel: () => Promise<"lite" | "pro">;
      setIaModel: (model: "lite" | "pro") => Promise<void>;
      getIaStyle: () => Promise<"fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado">;
      setIaStyle: (style: "fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado") => Promise<void>;
      getIaLanguage: () => Promise<"auto" | "pt" | "en" | "es">;
      setIaLanguage: (language: "auto" | "pt" | "en" | "es") => Promise<void>;
      getIaPrompt: (style: string) => Promise<{ text: string; defaultText: string; isCustomized: boolean }>;
      setIaPrompt: (style: string, text: string) => Promise<void>;
      resetIaPrompt: (style: string) => Promise<string>;
      getWidgetOpacity: () => Promise<number>;
      setWidgetOpacity: (value: number) => Promise<void>;
    };
  }
}

let apiKeyPromise: Promise<string> | null = null;

async function fetchApiKey(): Promise<string> {
  if (!apiKeyPromise) {
    apiKeyPromise = (async () => {
      try {
        const port = await window.widgetBridge.getApiServerPort();
        console.log("API port:", port);
        const res = await fetch(`http://localhost:${port}/api/soniox-api-key`);
        if (!res.ok) {
          const p = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(p.error ?? "Falha ao obter chave Soniox.");
        }
        const data = (await res.json()) as { api_key: string };
        console.log("API key obtained, length:", data.api_key.length);
        return data.api_key;
      } catch (err) {
        console.error("fetchApiKey failed:", err);
        throw err;
      }
    })().catch((err) => { apiKeyPromise = null; throw err; });
  }
  return apiKeyPromise;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <SonioxProvider apiKey={fetchApiKey}>
    <WidgetApp />
  </SonioxProvider>
);
