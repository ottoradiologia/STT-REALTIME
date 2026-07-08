import { app } from "electron";
import fs from "node:fs";
import path from "node:path";

export type RecordingMode = "radiologia" | "geral" | "ia";

// Modelo usado no modo IA: "lite" = rapido/barato, "pro" = melhor qualidade
export type IaModel = "lite" | "pro";

// Estilo de saida do modo IA (qual prompt o Gemini usa)
export type IaStyle = "fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado";

// Idioma do texto final do modo IA ("auto" = mesmo idioma falado)
export type IaLanguage = "auto" | "pt" | "en" | "es";

const VALID_MODES: RecordingMode[] = ["radiologia", "geral", "ia"];
const VALID_STYLES: IaStyle[] = ["fiel", "mensagem", "solicitacao", "profissional", "personalizado"];
const VALID_LANGUAGES: IaLanguage[] = ["auto", "pt", "en", "es"];

function normalizeMode(mode: unknown): RecordingMode {
  return VALID_MODES.includes(mode as RecordingMode) ? (mode as RecordingMode) : "radiologia";
}

function normalizeIaModel(model: unknown): IaModel {
  return model === "pro" ? "pro" : "lite";
}

function normalizeIaStyle(style: unknown): IaStyle {
  return VALID_STYLES.includes(style as IaStyle) ? (style as IaStyle) : "fiel";
}

function normalizeIaLanguage(language: unknown): IaLanguage {
  return VALID_LANGUAGES.includes(language as IaLanguage) ? (language as IaLanguage) : "auto";
}

interface Config {
  sonioxApiKey: string;
  selectedAudioDeviceId: string;
  autoLaunch: boolean;
  soundEnabled: boolean;
  hotkeyId: string;
  mode: RecordingMode;
  widgetOpacity: number;
  iaModel: IaModel;
  iaStyle: IaStyle;
  iaLanguage: IaLanguage;
  // Prompts editados pelo usuario; chave ausente = usa o prompt padrao do estilo
  iaPromptOverrides: Partial<Record<IaStyle, string>>;
}

const DEFAULTS: Config = {
  sonioxApiKey: "",
  selectedAudioDeviceId: "",
  autoLaunch: false,
  soundEnabled: true,
  hotkeyId: "ctrl+win",
  mode: "radiologia",
  widgetOpacity: 0.78,
  iaModel: "lite",
  iaStyle: "fiel",
  iaLanguage: "auto",
  iaPromptOverrides: {}
};

function getConfigPath(): string {
  return path.join(app.getPath("userData"), "radflow-config.json");
}

function readConfig(): Config {
  try {
    const file = getConfigPath();
    if (fs.existsSync(file)) {
      return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file, "utf-8")) };
    }
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

function writeConfig(partial: Partial<Config>): void {
  const config = { ...readConfig(), ...partial };
  const file = getConfigPath();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(config, null, 2), "utf-8");
}

export function getSavedApiKey(): string {
  return readConfig().sonioxApiKey.trim();
}

export function saveApiKey(key: string): void {
  writeConfig({ sonioxApiKey: key.trim() });
}

export function hasApiKey(): boolean {
  return getSavedApiKey().length > 0;
}

export function getSelectedAudioDeviceId(): string {
  return readConfig().selectedAudioDeviceId;
}

export function saveSelectedAudioDeviceId(id: string): void {
  writeConfig({ selectedAudioDeviceId: id });
}

export function getAutoLaunch(): boolean {
  return readConfig().autoLaunch;
}

export function saveAutoLaunch(enabled: boolean): void {
  writeConfig({ autoLaunch: enabled });
}

export function getSoundEnabled(): boolean {
  return readConfig().soundEnabled;
}

export function saveSoundEnabled(enabled: boolean): void {
  writeConfig({ soundEnabled: enabled });
}

export function getHotkeyId(): string {
  return readConfig().hotkeyId;
}

export function saveHotkeyId(id: string): void {
  writeConfig({ hotkeyId: id });
}

export function getMode(): RecordingMode {
  return normalizeMode(readConfig().mode);
}

export function saveMode(mode: RecordingMode): void {
  writeConfig({ mode: normalizeMode(mode) });
}

export function getIaModel(): IaModel {
  return normalizeIaModel(readConfig().iaModel);
}

export function saveIaModel(model: IaModel): void {
  writeConfig({ iaModel: normalizeIaModel(model) });
}

export function getIaStyle(): IaStyle {
  return normalizeIaStyle(readConfig().iaStyle);
}

export function saveIaStyle(style: IaStyle): void {
  writeConfig({ iaStyle: normalizeIaStyle(style) });
}

export function getIaLanguage(): IaLanguage {
  return normalizeIaLanguage(readConfig().iaLanguage);
}

export function saveIaLanguage(language: IaLanguage): void {
  writeConfig({ iaLanguage: normalizeIaLanguage(language) });
}

export function getIaPromptOverride(style: IaStyle): string {
  const overrides = readConfig().iaPromptOverrides;
  const text = overrides?.[normalizeIaStyle(style)];
  return typeof text === "string" ? text : "";
}

/** Texto vazio remove o override (volta ao prompt padrao do estilo). */
export function saveIaPromptOverride(style: IaStyle, text: string): void {
  const key = normalizeIaStyle(style);
  const overrides = { ...(readConfig().iaPromptOverrides ?? {}) };
  if (text.trim()) {
    overrides[key] = text;
  } else {
    delete overrides[key];
  }
  writeConfig({ iaPromptOverrides: overrides });
}

export function getWidgetOpacity(): number {
  const v = readConfig().widgetOpacity;
  if (typeof v !== "number" || Number.isNaN(v)) return 0.78;
  return Math.max(0.3, Math.min(1, v));
}

export function saveWidgetOpacity(value: number): void {
  const clamped = Math.max(0.3, Math.min(1, Number(value) || 0.78));
  writeConfig({ widgetOpacity: clamped });
}
