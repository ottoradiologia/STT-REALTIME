import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { MicrophoneSource } from "@soniox/client";
import { useRadiologyRecording, type RadiologyTranscriptSnapshot } from "@soniox-lab/index";
import { finalizeMedicalDictationPtBr } from "@soniox-lab/punctuation";
import { useAudioWaveform } from "./useAudioWaveform";
import { useGeminiRecording } from "./useGeminiRecording";
import { SettingsPanel } from "./SettingsPanel";
import logoUrl from "./assets/logo.png";
import beepUrl from "./assets/beep.mp3";

export function WidgetApp() {
  const [snapshot, setSnapshot] = useState<RadiologyTranscriptSnapshot | null>(null);
  const [copied, setCopied] = useState(false);
  const [startRequested, setStartRequested] = useState(false);
  const [hasEverRecorded, setHasEverRecorded] = useState(false);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null); // null = loading
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [audioDeviceId, setAudioDeviceId] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mode, setMode] = useState<"radiologia" | "geral" | "ia">("radiologia");
  const [widgetOpacity, setWidgetOpacity] = useState(0.78);
  const [iaText, setIaText] = useState("");
  const [iaError, setIaError] = useState("");
  const snapshotRef = useRef<RadiologyTranscriptSnapshot | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const recordingRef = useRef<ReturnType<typeof useRadiologyRecording> | null>(null);
  const geminiRef = useRef<ReturnType<typeof useGeminiRecording> | null>(null);
  const baselineTextRef = useRef("");
  const iaTextRef = useRef("");
  const soundEnabledRef = useRef(true);
  const modeRef = useRef<"radiologia" | "geral" | "ia">("radiologia");

  iaTextRef.current = iaText;

  // Play beep sound (high pitch = start, low pitch = stop)
  const playBeep = useCallback((type: "start" | "stop") => {
    if (!soundEnabledRef.current) return;
    const audio = new Audio(beepUrl);
    audio.volume = type === "start" ? 0.3 : 0.2;
    audio.playbackRate = type === "start" ? 1.3 : 0.8;
    audio.play().catch(() => {});
  }, []);

  // Load saved settings on mount
  useEffect(() => {
    window.widgetBridge.hasApiKey().then((has) => {
      setNeedsSetup(!has);
    });
    window.widgetBridge.getSelectedAudioDeviceId().then((id) => {
      setAudioDeviceId(id || "");
    });
    window.widgetBridge.getSoundEnabled().then((enabled) => {
      setSoundEnabled(enabled);
      soundEnabledRef.current = enabled;
    });
    window.widgetBridge.getMode().then((m) => {
      setMode(m);
      modeRef.current = m;
    });
    window.widgetBridge.getWidgetOpacity().then((v) => {
      setWidgetOpacity(v);
    });
  }, []);

  // Apply opacity as CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty("--widget-opacity", String(widgetOpacity));
  }, [widgetOpacity]);

  const handleSnapshot = useCallback((s: RadiologyTranscriptSnapshot) => {
    snapshotRef.current = s;
    setSnapshot(s);
  }, []);

  // Create custom MicrophoneSource when a specific device is selected
  const micSource = useMemo(() => {
    if (!audioDeviceId) return undefined;
    return new MicrophoneSource({
      constraints: {
        deviceId: { exact: audioDeviceId },
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
        sampleRate: 16000
      }
    });
  }, [audioDeviceId]);

  const recording = useRadiologyRecording({
    onSnapshot: handleSnapshot,
    onError: (msg) => console.error("STT:", msg),
    source: micSource,
    // No modo IA o Soniox fica ocioso; passamos um modo valido qualquer.
    mode: mode === "ia" ? "geral" : mode
  });

  recordingRef.current = recording;

  const gemini = useGeminiRecording({
    deviceId: audioDeviceId || undefined,
    onError: (msg) => {
      setIaError(msg);
      console.error("Gemini:", msg);
    }
  });

  geminiRef.current = gemini;

  const isIaMode = mode === "ia";
  const isRecording = isIaMode ? gemini.state === "recording" : recording.state === "recording";
  const isProcessingIa = isIaMode && gemini.state === "processing";
  const isConnecting = !isIaMode && startRequested && !isRecording;
  const bars = useAudioWaveform(isRecording, audioDeviceId || undefined);

  useEffect(() => {
    if (isRecording) {
      setStartRequested(false);
      setHasEverRecorded(true);
    }
  }, [isRecording]);

  const finalText = isIaMode ? iaText : (snapshot?.finalTextMedical ?? "");
  const partialText = isIaMode ? "" : (snapshot?.partialTextMedical ?? "");
  const displayText = isIaMode ? iaText : (snapshot?.textMedical ?? "");
  const hasText = !!displayText;

  // Auto-resize: observa o tamanho real do conteudo via ResizeObserver.
  // Cobre tambem mudancas internas do SettingsPanel (carregamento async,
  // linhas do modo IA, aviso de conflito e relatorio do teste de atalho),
  // que nao passam pelo estado deste componente.
  const containerRef = useCallback((el: HTMLDivElement | null) => {
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    if (!el) return;
    const requestResize = () => {
      window.widgetBridge.resize(el.scrollHeight + 2);
    };
    resizeObserverRef.current = new ResizeObserver(requestResize);
    resizeObserverRef.current.observe(el);
    requestResize();
  }, []);

  // Manual toggle
  const handleToggleRec = useCallback(() => {
    setCopied(false);
    setShowSettings(false);

    // Modo IA (Gemini): grava local -> processa -> mostra texto limpo
    if (modeRef.current === "ia") {
      const g = geminiRef.current;
      if (!g) return;
      if (g.state === "recording") {
        setStartRequested(false);
        playBeep("stop");
        g.stopAndProcess().then((text) => {
          if (text) setIaText(text);
        });
      } else if (g.state === "idle") {
        setIaText("");
        setIaError("");
        setStartRequested(true);
        playBeep("start");
        g.start().catch((e) => {
          setStartRequested(false);
          setIaError(e instanceof Error ? e.message : "Erro ao acessar o microfone");
        });
      }
      return;
    }

    const rec = recordingRef.current;
    if (!rec) return;
    if (rec.state === "recording" || rec.state === "paused") {
      setStartRequested(false);
      playBeep("stop");
      rec.stop();
    } else {
      baselineTextRef.current = snapshotRef.current?.finalTextRaw ?? "";
      setSnapshot(null);
      setStartRequested(true);
      playBeep("start");
      rec.start();
    }
  }, [playBeep]);

  // Copy
  const handleCopy = useCallback(() => {
    let text: string;
    if (modeRef.current === "ia") {
      text = iaTextRef.current;
    } else {
      const fullRaw = snapshotRef.current?.finalTextRaw ?? "";
      const baseline = baselineTextRef.current;
      const newRaw = fullRaw.startsWith(baseline) ? fullRaw.slice(baseline.length).trim() : fullRaw;
      text = modeRef.current === "geral" ? newRaw : finalizeMedicalDictationPtBr(newRaw);
    }
    if (text) {
      window.widgetBridge.copyText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, []);

  // Clear text
  const handleClear = useCallback(() => {
    setSnapshot(null);
    snapshotRef.current = null;
    baselineTextRef.current = "";
    setIaText("");
    setIaError("");
    setCopied(false);
  }, []);

  // Descarta a gravacao do modo IA SEM enviar ao Gemini (botao lixeira).
  const handleDiscard = useCallback(() => {
    geminiRef.current?.cancel();
    setStartRequested(false);
    setIaText("");
    setIaError("");
    setCopied(false);
    playBeep("stop");
  }, [playBeep]);

  // Sound toggle from settings
  const handleSoundToggle = useCallback((enabled: boolean) => {
    setSoundEnabled(enabled);
    soundEnabledRef.current = enabled;
    window.widgetBridge.setSoundEnabled(enabled);
  }, []);

  // Opacity change from settings
  const handleOpacityChange = useCallback((value: number) => {
    setWidgetOpacity(value);
    window.widgetBridge.setWidgetOpacity(value);
  }, []);

  // Mode change from settings
  const handleModeChange = useCallback((nextMode: "radiologia" | "geral" | "ia") => {
    if (recordingRef.current?.state === "recording") {
      recordingRef.current.stop();
    }
    geminiRef.current?.cancel();
    setStartRequested(false);
    setSnapshot(null);
    setIaText("");
    setIaError("");
    setMode(nextMode);
    modeRef.current = nextMode;
    window.widgetBridge.setMode(nextMode);
  }, []);

  // Device change from settings
  const handleDeviceChange = useCallback((deviceId: string) => {
    // Stop recording if active before switching device
    if (recordingRef.current?.state === "recording") {
      recordingRef.current.stop();
      setStartRequested(false);
    }
    geminiRef.current?.cancel();
    setAudioDeviceId(deviceId);
  }, []);

  // Save API key
  const handleSaveKey = useCallback(async () => {
    const key = apiKeyInput.trim();
    if (!key) {
      setSetupError("Cole a chave da API Soniox");
      return;
    }
    setSavingKey(true);
    setSetupError("");
    try {
      await window.widgetBridge.saveApiKey(key);
      setNeedsSetup(false);
    } catch {
      setSetupError("Erro ao salvar");
    }
    setSavingKey(false);
  }, [apiKeyInput]);

  const needsSetupRef = useRef(needsSetup);
  needsSetupRef.current = needsSetup;

  // IPC — register ONCE on mount, use refs to access latest state
  useEffect(() => {
    const bridge = window.widgetBridge;

    bridge.onStartRecording(() => {
      if (needsSetupRef.current) return;
      setCopied(false);
      setShowSettings(false);
      if (modeRef.current === "ia") {
        // Ignora se ainda gravando ou processando (o main nao rastreia o "processing").
        if (geminiRef.current?.state !== "idle") return;
        setIaText("");
        setIaError("");
        setStartRequested(true);
        playBeep("start");
        geminiRef.current?.start().catch((e) => {
          setStartRequested(false);
          setIaError(e instanceof Error ? e.message : "Erro ao acessar o microfone");
        });
        return;
      }
      baselineTextRef.current = snapshotRef.current?.finalTextRaw ?? "";
      setSnapshot(null);
      setStartRequested(true);
      playBeep("start");
      recordingRef.current?.start();
    });

    // Janela escondida pelo main (ex.: Alt+F4 interceptado): para tudo SEM colar
    bridge.onCancelRecording(() => {
      setStartRequested(false);
      recordingRef.current?.stop();
      geminiRef.current?.cancel();
    });

    bridge.onStopAndPaste(() => {
      setStartRequested(false);
      playBeep("stop");

      // Modo IA: para a captura, processa no Gemini e cola o texto limpo.
      if (modeRef.current === "ia") {
        const g = geminiRef.current;
        if (g && g.state === "recording") {
          g.stopAndProcess().then((text) => {
            if (text) {
              setIaText(text);
              bridge.sendFinalText(text);
            }
            // Se vazio (erro/silencio), o widget continua visivel mostrando o erro.
          });
        }
        return;
      }

      const rec = recordingRef.current;
      if (rec && (rec.state === "recording" || rec.state === "paused")) {
        rec.stop();
        // Wait for Soniox to finalize pending audio
        const waitForFinal = () => {
          const snap = snapshotRef.current;
          if (!snap?.partialTextRaw || snap.partialTextRaw.trim() === "") {
            // Get only NEW text by removing baseline
            const fullRaw = snap?.finalTextRaw ?? "";
            const baseline = baselineTextRef.current;
            const newRaw = fullRaw.startsWith(baseline)
              ? fullRaw.slice(baseline.length).trim()
              : fullRaw;
            // Normalize only the new portion (skip in modo geral)
            const newMedical = modeRef.current === "geral" ? newRaw : finalizeMedicalDictationPtBr(newRaw);
            bridge.sendFinalText(newMedical);
          } else {
            setTimeout(waitForFinal, 100);
          }
        };
        setTimeout(waitForFinal, 200);
      } else {
        const snap = snapshotRef.current;
        const fullRaw = snap?.finalTextRaw ?? "";
        const baseline = baselineTextRef.current;
        const newRaw = fullRaw.startsWith(baseline)
          ? fullRaw.slice(baseline.length).trim()
          : fullRaw;
        const newMedical = modeRef.current === "geral" ? newRaw : finalizeMedicalDictationPtBr(newRaw);
        bridge.sendFinalText(newMedical);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        setStartRequested(false);
        recordingRef.current?.stop();
        geminiRef.current?.cancel();
        window.widgetBridge.hideWidget();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSettings]);

  const dotClass = isRecording ? "active" : (isConnecting || isProcessingIa) ? "connecting" : "";
  const showWelcome = !isRecording && !isConnecting && !hasText && !hasEverRecorded && !needsSetup && !showSettings;

  // Loading state
  if (needsSetup === null) {
    return <div className="widget" ref={containerRef}><div className="widget-bar"><span className="status-label connecting-label">Carregando...</span></div></div>;
  }

  // Setup screen — no API key
  if (needsSetup) {
    return (
      <div className="widget" ref={containerRef}>
        <div className="setup">
          <div className="setup-title">RADFLOW - Configuracao</div>
          <div className="setup-desc">
            Cole abaixo a chave da API Soniox para ativar o reconhecimento de voz.
          </div>
          <input
            className="setup-input"
            type="password"
            placeholder="Cole a API Key aqui..."
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSaveKey()}
            autoFocus
          />
          {setupError && <div className="setup-error">{setupError}</div>}
          <button className="btn btn-save" onClick={handleSaveKey} disabled={savingKey}>
            {savingKey ? "Salvando..." : "Salvar e ativar"}
          </button>
          <div className="setup-hint">
            A chave fica salva localmente no seu computador.
            Obtenha em soniox.com
          </div>
          <div className="welcome-dev">Desenvolvido por LEO - Laudos Estruturados Online | L.e.o. Desenvolvimento de Softwares LTDA | CNPJ 34.133.345/0001-35</div>
        </div>
      </div>
    );
  }

  return (
    <div className="widget" ref={containerRef}>
      {/* Welcome — first launch */}
      {showWelcome && (
        <div className="welcome">
          <div className="welcome-title">RADFLOW</div>
          <div className="welcome-steps">
            <div className="welcome-step">
              <span className="step-key">Ctrl+Win</span>
              <span className="step-desc">Aperte para gravar; aperte de novo para parar e colar</span>
            </div>
            <div className="welcome-step">
              <span className="step-key">Gravar</span>
              <span className="step-desc">Ou clique no botao abaixo</span>
            </div>
            <div className="welcome-step">
              <span className="step-key">Copiar</span>
              <span className="step-desc">Botao copiar aparece com o texto</span>
            </div>
            <div className="welcome-step">
              <span className="step-key">Esc</span>
              <span className="step-desc">Cancela e esconde o widget</span>
            </div>
          </div>
          <div className="welcome-hint">Clique direito no icone da bandeja para configurar atalhos</div>
          <div className="welcome-dev">Desenvolvido por LEO - Laudos Estruturados Online | L.e.o. Desenvolvimento de Softwares LTDA | CNPJ 34.133.345/0001-35</div>
        </div>
      )}

      <div className="widget-bar">
        <img src={logoUrl} alt="" className="widget-logo" />

        <div className={`rec-dot ${dotClass}`}>
          {isRecording && <span className="rec-pulse" />}
          {(isConnecting || isProcessingIa) && <span className="rec-spin" />}
        </div>

        <div className="wave">
          {bars.map((a, i) => (
            <div key={i} className="wave-bar" style={{
              height: `${Math.max(3, a * 26)}px`,
              opacity: isRecording ? 0.5 + a * 0.5 : 0.12
            }} />
          ))}
        </div>

        {isConnecting && <span className="status-label connecting-label">Conectando...</span>}
        {isProcessingIa && <span className="status-label connecting-label">Processando IA...</span>}
        {isRecording && !hasText && <span className="status-label ready-label">Fale agora</span>}

        <button
          className={`btn ${isRecording ? "btn-stop" : (isConnecting || isProcessingIa) ? "btn-connecting" : "btn-rec"}`}
          onClick={handleToggleRec}
          disabled={isConnecting || isProcessingIa}
        >
          {isProcessingIa ? (
            "Processando..."
          ) : isConnecting ? (
            "Conectando..."
          ) : isRecording ? (
            <>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="none">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
              Parar
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10a7 7 0 0 0 14 0" />
              </svg>
              Gravar
            </>
          )}
        </button>

        {isIaMode && isRecording && (
          <button className="btn btn-discard" onClick={handleDiscard} title="Descartar gravacao (nao processar)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            </svg>
          </button>
        )}

        {hasText && !isRecording && (
          <button className="btn btn-clear" onClick={handleClear} title="Limpar texto">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            </svg>
          </button>
        )}

        {hasText && (
          <button className="btn btn-copy" onClick={handleCopy} title="Copiar texto">
            {copied ? (
              <>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Copiado
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                Copiar
              </>
            )}
          </button>
        )}

        {/* Gear — settings toggle */}
        <button className="btn btn-gear" onClick={() => setShowSettings(s => !s)} title="Configuracoes">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        <button className="btn btn-close" onClick={() => window.widgetBridge.closeApp()} title="Minimizar">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Settings panel */}
      {showSettings && (
        <SettingsPanel
          selectedDeviceId={audioDeviceId}
          onDeviceChange={handleDeviceChange}
          soundEnabled={soundEnabled}
          onSoundToggle={handleSoundToggle}
          mode={mode}
          onModeChange={handleModeChange}
          widgetOpacity={widgetOpacity}
          onOpacityChange={handleOpacityChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {hasText && (
        <div className="transcript">
          <span className="t-final">{finalText}</span>
          {partialText && <span className="t-partial"> {partialText}</span>}
        </div>
      )}

      {iaError && !isRecording && !isProcessingIa && (
        <div className="ia-error">{iaError}</div>
      )}
    </div>
  );
}
