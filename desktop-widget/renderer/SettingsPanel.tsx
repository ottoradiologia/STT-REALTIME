import { useState, useEffect, useCallback } from "react";

type AudioDevice = {
  deviceId: string;
  label: string;
};

type HotkeyOption = {
  id: string;
  label: string;
  mode: string;
  warning?: string;
};

type HotkeyTestState =
  | { kind: "idle" }
  | { kind: "running" }
  | {
      kind: "done";
      result: {
        detected: boolean;
        hookActive: boolean;
        hotkeyId: string;
        latencyMs?: number;
        foregroundChanged?: boolean;
        reason?: "timeout" | "cancelled";
      };
    };

type SettingsPanelProps = {
  selectedDeviceId: string;
  onDeviceChange: (deviceId: string) => void;
  soundEnabled: boolean;
  onSoundToggle: (enabled: boolean) => void;
  mode: "radiologia" | "geral" | "ia";
  onModeChange: (mode: "radiologia" | "geral" | "ia") => void;
  widgetOpacity: number;
  onOpacityChange: (value: number) => void;
  onClose: () => void;
};

type HotkeyTestResult = Extract<HotkeyTestState, { kind: "done" }>["result"];

function HotkeyTestReport({ result, onOpenLog }: { result: HotkeyTestResult; onOpenLog: () => void }) {
  // Caso 1: detectado e foco preservado — tudo certo
  if (result.detected && !result.foregroundChanged) {
    return (
      <div className="hotkey-test-report ok">
        OK — atalho detectado em {result.latencyMs}ms
      </div>
    );
  }

  // Caso 2: detectado, mas Windows roubou o foco
  if (result.detected && result.foregroundChanged) {
    return (
      <div className="hotkey-test-report warn">
        Atalho detectado, MAS o Windows mudou o foco — provavelmente outra acao
        do sistema esta consumindo essa combinacao.
        <div className="hotkey-test-hint-line">Tente F2, F3 ou F4 (sem conflito conhecido).</div>
      </div>
    );
  }

  // Caso 4: hook nao esta ativo
  if (!result.hookActive) {
    return (
      <div className="hotkey-test-report err">
        uiohook nao esta ativo — antivirus ou permissao bloqueando o componente nativo.
        <div className="hotkey-test-hint-line">
          <button className="btn-link" onClick={onOpenLog}>Abrir log</button>
        </div>
      </div>
    );
  }

  // Caso 3: hook ativo mas timeout
  return (
    <div className="hotkey-test-report err">
      Nada detectado em 8s — outro app deve estar capturando antes do RADFLOW
      (overlay de jogo, automacao tipo AutoHotKey, leitor de tela).
      <div className="hotkey-test-hint-line">
        Feche apps de overlay/automacao e teste de novo.{" "}
        <button className="btn-link" onClick={onOpenLog}>Abrir log</button>
      </div>
    </div>
  );
}

type IaStyle = "fiel" | "mensagem" | "solicitacao" | "profissional" | "personalizado";
type IaLanguage = "auto" | "pt" | "en" | "es";

export function SettingsPanel({ selectedDeviceId, onDeviceChange, soundEnabled, onSoundToggle, mode, onModeChange, widgetOpacity, onOpacityChange, onClose }: SettingsPanelProps) {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [hotkeyOptions, setHotkeyOptions] = useState<HotkeyOption[]>([]);
  const [activeHotkey, setActiveHotkey] = useState("");
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [iaModel, setIaModel] = useState<"lite" | "pro">("lite");
  const [iaStyle, setIaStyle] = useState<IaStyle>("fiel");
  const [iaLanguage, setIaLanguage] = useState<IaLanguage>("auto");
  const [loading, setLoading] = useState(true);
  const [hotkeyTest, setHotkeyTest] = useState<HotkeyTestState>({ kind: "idle" });
  const [promptEditorOpen, setPromptEditorOpen] = useState(false);
  const [promptDraft, setPromptDraft] = useState("");
  const [promptIsCustomized, setPromptIsCustomized] = useState(false);
  const [promptSavedFlash, setPromptSavedFlash] = useState(false);

  useEffect(() => {
    async function load() {
      // Force permission so labels are available
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
      } catch { /* ignore */ }

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = allDevices
        .filter(d => d.kind === "audioinput")
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microfone ${i + 1}`
        }));
      setDevices(audioInputs);

      const [al, hkOpts, hkId, iaM, iaS, iaL] = await Promise.all([
        window.widgetBridge.getAutoLaunch(),
        window.widgetBridge.getHotkeyOptions(),
        window.widgetBridge.getHotkey(),
        window.widgetBridge.getIaModel(),
        window.widgetBridge.getIaStyle(),
        window.widgetBridge.getIaLanguage()
      ]);
      setAutoLaunch(al);
      setHotkeyOptions(hkOpts);
      setActiveHotkey(hkId);
      setIaModel(iaM);
      setIaStyle(iaS);
      setIaLanguage(iaL);
      setLoading(false);
    }
    load();
  }, []);

  const handleDeviceChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    onDeviceChange(id);
    window.widgetBridge.saveSelectedAudioDeviceId(id);
  }, [onDeviceChange]);

  const handleIaModelChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const m = e.target.value as "lite" | "pro";
    setIaModel(m);
    window.widgetBridge.setIaModel(m);
  }, []);

  const handleIaStyleChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const s = e.target.value as IaStyle;
    setIaStyle(s);
    window.widgetBridge.setIaStyle(s);
  }, []);

  const handleIaLanguageChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const l = e.target.value as IaLanguage;
    setIaLanguage(l);
    window.widgetBridge.setIaLanguage(l);
  }, []);

  // Carrega o prompt do estilo selecionado (efetivo + flag de modificado).
  // Roda na montagem e a cada troca de estilo — descarta edicao nao salva.
  useEffect(() => {
    let cancelled = false;
    window.widgetBridge.getIaPrompt(iaStyle).then((p) => {
      if (cancelled) return;
      setPromptDraft(p.text);
      setPromptIsCustomized(p.isCustomized);
    });
    return () => { cancelled = true; };
  }, [iaStyle]);

  const handleSavePrompt = useCallback(async () => {
    await window.widgetBridge.setIaPrompt(iaStyle, promptDraft);
    const p = await window.widgetBridge.getIaPrompt(iaStyle);
    setPromptDraft(p.text);
    setPromptIsCustomized(p.isCustomized);
    setPromptSavedFlash(true);
    setTimeout(() => setPromptSavedFlash(false), 1500);
  }, [iaStyle, promptDraft]);

  const handleResetPrompt = useCallback(async () => {
    const defaultText = await window.widgetBridge.resetIaPrompt(iaStyle);
    setPromptDraft(defaultText);
    setPromptIsCustomized(false);
  }, [iaStyle]);

  const handleHotkeyChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setActiveHotkey(id);
    setHotkeyTest({ kind: "idle" });
    window.widgetBridge.setHotkey(id);
  }, []);

  const handleTestHotkey = useCallback(async () => {
    setHotkeyTest({ kind: "running" });
    const result = await window.widgetBridge.runHotkeyTest();
    setHotkeyTest({ kind: "done", result });
  }, []);

  const handleOpenLog = useCallback(() => {
    window.widgetBridge.openLog();
  }, []);

  const handleAutoLaunch = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const enabled = e.target.checked;
    setAutoLaunch(enabled);
    window.widgetBridge.setAutoLaunch(enabled);
  }, []);

  if (loading) {
    return (
      <div className="settings-panel">
        <span className="settings-loading">Carregando...</span>
      </div>
    );
  }

  return (
    <div className="settings-panel">
      <div className="settings-header">
        <span className="settings-title">Configuracoes</span>
        <button className="btn btn-close-settings" onClick={onClose} title="Fechar configuracoes">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="settings-row">
        <label className="settings-label">Modo de operacao</label>
        <select
          className="settings-select"
          value={mode}
          onChange={(e) => onModeChange(e.target.value as "radiologia" | "geral" | "ia")}
        >
          <option value="radiologia">Radiologico</option>
          <option value="geral">Geral (pontuacao automatica)</option>
          <option value="ia">IA (Gemini) - texto limpo</option>
        </select>
      </div>

      {mode === "ia" && (
        <>
          <div className="settings-row">
            <label className="settings-label">Modelo IA</label>
            <select
              className="settings-select"
              value={iaModel}
              onChange={handleIaModelChange}
            >
              <option value="lite">Rapido - Gemini 3.1 Flash Lite</option>
              <option value="pro">Melhor - Gemini 3.5 Flash</option>
            </select>
          </div>

          <div className="settings-row">
            <label className="settings-label">Estilo do texto</label>
            <select
              className="settings-select"
              value={iaStyle}
              onChange={handleIaStyleChange}
            >
              <option value="fiel">Fiel (so limpa)</option>
              <option value="mensagem">Mensagem (WhatsApp)</option>
              <option value="solicitacao">Solicitacao / pedido</option>
              <option value="profissional">Profissional (formal)</option>
              <option value="personalizado">Personalizado (editavel)</option>
            </select>
            <div className="prompt-toggle-row">
              <button
                className="btn-test-hotkey"
                onClick={() => setPromptEditorOpen(o => !o)}
              >
                {promptEditorOpen ? "Fechar editor" : "Editar prompt"}
              </button>
              {promptIsCustomized && <span className="prompt-modified-badge">modificado</span>}
            </div>
            {promptEditorOpen && (
              <div className="prompt-editor">
                <textarea
                  className="prompt-textarea"
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  spellCheck={false}
                  rows={10}
                />
                <div className="prompt-editor-actions">
                  <button className="btn-prompt-save" onClick={handleSavePrompt}>
                    {promptSavedFlash ? "Salvo!" : "Salvar"}
                  </button>
                  <button className="btn-test-hotkey" onClick={handleResetPrompt}>
                    Restaurar padrao
                  </button>
                </div>
                <div className="prompt-editor-hint">
                  O prompt vale para o estilo selecionado acima. Regras de idioma e de
                  obediencia a comandos ditados sao adicionadas automaticamente no final.
                </div>
              </div>
            )}
          </div>

          <div className="settings-row">
            <label className="settings-label">Idioma de saida</label>
            <select
              className="settings-select"
              value={iaLanguage}
              onChange={handleIaLanguageChange}
            >
              <option value="auto">Automatico (idioma falado)</option>
              <option value="pt">Portugues (Brasil)</option>
              <option value="en">Ingles</option>
              <option value="es">Espanhol</option>
            </select>
          </div>
        </>
      )}

      <div className="settings-row">
        <label className="settings-label">Microfone</label>
        <select
          className="settings-select"
          value={selectedDeviceId}
          onChange={handleDeviceChange}
        >
          <option value="">Padrao do sistema</option>
          {devices.map(d => (
            <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
          ))}
        </select>
      </div>

      <div className="settings-row">
        <label className="settings-label">Tecla de atalho</label>
        <select
          className="settings-select"
          value={activeHotkey}
          onChange={handleHotkeyChange}
        >
          {hotkeyOptions.map(h => (
            <option key={h.id} value={h.id}>
              {h.label}{h.mode === "ptt" ? " (segurar)" : ""}
            </option>
          ))}
        </select>
        {(() => {
          const sel = hotkeyOptions.find(h => h.id === activeHotkey);
          return sel?.warning ? (
            <div className="hotkey-warning">{sel.warning}</div>
          ) : null;
        })()}
        <div className="hotkey-test-row">
          <button
            className="btn-test-hotkey"
            onClick={handleTestHotkey}
            disabled={hotkeyTest.kind === "running"}
          >
            {hotkeyTest.kind === "running" ? "Aguardando..." : "Testar atalho"}
          </button>
          {hotkeyTest.kind === "running" && (
            <span className="hotkey-test-hint">
              Pressione {hotkeyOptions.find(h => h.id === activeHotkey)?.label ?? "o atalho"} agora
            </span>
          )}
        </div>
        {hotkeyTest.kind === "done" && (
          <HotkeyTestReport result={hotkeyTest.result} onOpenLog={handleOpenLog} />
        )}
      </div>

      <div className="settings-row">
        <label className="settings-label">
          Opacidade do widget <span style={{ color: "#aaa", float: "right" }}>{Math.round(widgetOpacity * 100)}%</span>
        </label>
        <input
          type="range"
          min="0.3"
          max="1"
          step="0.05"
          value={widgetOpacity}
          onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
          style={{ width: "100%" }}
        />
      </div>

      <div className="settings-row">
        <label className="settings-checkbox-label">
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={(e) => onSoundToggle(e.target.checked)}
          />
          Som ao iniciar/parar gravacao
        </label>
      </div>

      <div className="settings-row">
        <label className="settings-checkbox-label">
          <input
            type="checkbox"
            checked={autoLaunch}
            onChange={handleAutoLaunch}
          />
          Iniciar com o Windows
        </label>
      </div>
    </div>
  );
}
