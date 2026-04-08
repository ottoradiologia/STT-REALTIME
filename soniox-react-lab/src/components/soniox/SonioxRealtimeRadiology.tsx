import { useMemo, useState } from "react";
import { useRadiologyRecording, type RadiologyTranscriptSnapshot } from "./useRadiologyRecording";
import { finalizeMedicalDictationPtBr, normalizeMedicalDictationPtBrRealtime } from "./punctuation";

export type TranscriptViewMode = "raw" | "medical";
export type RecordingUiMode = "full" | "medical";

type SonioxRealtimeRadiologyProps = {
  title?: string;
  uiMode?: RecordingUiMode;
  viewMode?: TranscriptViewMode;
  onViewModeChange?: (mode: TranscriptViewMode) => void;
  onSnapshot?: (snapshot: RadiologyTranscriptSnapshot) => void;
  onError?: (message: string) => void;
};

export default function SonioxRealtimeRadiology({
  title = "Reconhecimento em tempo real (PT-BR - Radiologia)",
  uiMode = "full",
  viewMode,
  onViewModeChange,
  onSnapshot,
  onError
}: SonioxRealtimeRadiologyProps) {
  const recording = useRadiologyRecording({ onSnapshot, onError });
  const [internalViewMode, setInternalViewMode] = useState<TranscriptViewMode>("medical");
  const selectedViewMode = viewMode ?? internalViewMode;

  const utterances = useMemo(() => {
    return Array.isArray(recording.utterances) ? recording.utterances : [];
  }, [recording.utterances]);

  const finalRawText = useMemo(() => recording.finalText || "", [recording.finalText]);
  const finalMedicalText = useMemo(() => {
    return recording.state === "stopped"
      ? finalizeMedicalDictationPtBr(finalRawText)
      : normalizeMedicalDictationPtBrRealtime(finalRawText);
  }, [finalRawText, recording.state]);

  const finalDisplayText = useMemo(() => {
    return selectedViewMode === "medical" ? finalMedicalText : finalRawText;
  }, [selectedViewMode, finalMedicalText, finalRawText]);

  const partialDisplayText = useMemo(() => {
    if (selectedViewMode === "medical") {
      return normalizeMedicalDictationPtBrRealtime(recording.partialText || "");
    }
    return recording.partialText || "";
  }, [recording.partialText, selectedViewMode]);

  const renderedUtterances = useMemo(() => {
    return utterances
      .map((utterance: { text?: string }) => {
        const baseText = utterance.text || "";
        return selectedViewMode === "medical" ? normalizeMedicalDictationPtBrRealtime(baseText) : baseText;
      })
      .filter((text) => text.trim().length > 0);
  }, [selectedViewMode, utterances]);

  function handleModeChange(mode: TranscriptViewMode) {
    setInternalViewMode(mode);
    onViewModeChange?.(mode);
  }

  function handleMicToggle() {
    if (recording.isActive) {
      recording.stop();
      return;
    }
    recording.start();
  }

  const isMedicalUi = uiMode === "medical";

  return (
    <section style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p>
        Estado: <strong>{recording.state}</strong>
      </p>
      {isMedicalUi ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <button onClick={handleMicToggle}>
            {recording.isActive ? "Parar microfone" : "Iniciar microfone"}
          </button>
          <button onClick={() => recording.clearTranscript()}>Limpar texto</button>
        </div>
      ) : (
        <>
          <fieldset style={{ border: "none", padding: 0, margin: "0 0 12px 0" }}>
            <legend style={{ fontWeight: "bold", marginBottom: 6 }}>Modo de exibicao</legend>
            <label style={{ marginRight: 12 }}>
              <input
                type="radio"
                name="transcript-mode"
                checked={selectedViewMode === "raw"}
                onChange={() => handleModeChange("raw")}
              />{" "}
              Bruto
            </label>
            <label>
              <input
                type="radio"
                name="transcript-mode"
                checked={selectedViewMode === "medical"}
                onChange={() => handleModeChange("medical")}
              />{" "}
              Ditado Medico
            </label>
          </fieldset>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <button onClick={() => recording.start()} disabled={recording.isActive}>
              Iniciar
            </button>
            <button onClick={() => recording.stop()} disabled={!recording.isActive}>
              Parar
            </button>
            <button onClick={() => recording.pause()} disabled={!recording.isRecording}>
              Pausar
            </button>
            <button onClick={() => recording.resume()} disabled={!recording.isPaused}>
              Retomar
            </button>
            <button onClick={() => recording.finalize()} disabled={!recording.isActive}>
              Finalizar trecho
            </button>
            <button onClick={() => recording.clearTranscript()}>Limpar texto</button>
          </div>
        </>
      )}

      {!isMedicalUi ? (
        <div style={{ display: "grid", gap: 10 }}>
          <div>
            <strong>Parcial:</strong>
            <div style={{ whiteSpace: "pre-wrap" }}>{partialDisplayText || "-"}</div>
          </div>
          <div>
            <strong>Final:</strong>
            <div style={{ whiteSpace: "pre-wrap" }}>{finalDisplayText || "-"}</div>
          </div>
        </div>
      ) : null}

      {!isMedicalUi ? (
        <div style={{ marginTop: 12 }}>
          <strong>Utterances detectadas:</strong>
          <ul>
            {renderedUtterances.length === 0 ? <li>Nenhuma ainda.</li> : null}
            {renderedUtterances.map((text, index) => (
              <li key={`${text}-${index}`} style={{ whiteSpace: "pre-wrap" }}>
                {text || "(vazio)"}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {recording.error ? (
        <p style={{ color: "crimson", marginBottom: 0 }}>
          Erro: {recording.error instanceof Error ? recording.error.message : String(recording.error)}
        </p>
      ) : null}
    </section>
  );
}
