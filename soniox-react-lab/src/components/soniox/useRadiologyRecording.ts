import { useEffect } from "react";
import {
  useRecording,
  type RecordingSnapshot,
  type UseRecordingConfig,
  type UseRecordingReturn
} from "@soniox/react";
import type { AudioSource } from "@soniox/client";
import { radiologyContext } from "./radiologyContext";
import {
  finalizeMedicalDictationPtBr,
  medicalDictationTextToQuillHtml,
  medicalDictationTextToBrText,
  normalizeMedicalDictationPtBrRealtime
} from "./punctuation";

export type RadiologyTranscriptSnapshot = {
  partialTextLive: string;
  finalTextLive: string;
  liveText: string;
  finalTextRaw: string;
  finalTextMedical: string;
  finalTextWithBr: string;
  partialTextRaw: string;
  partialTextMedical: string;
  partialTextWithBr: string;
  textRaw: string;
  textMedical: string;
  textWithBr: string;
  finalTextQuillHtml: string;
  partialTextQuillHtml: string;
  textQuillHtml: string;
  finalText: string;
  partialText: string;
  text: string;
  state: RecordingSnapshot["state"];
};

export type RadiologyRecordingMode = "radiologia" | "geral";

export type UseRadiologyRecordingOptions = {
  onSnapshot?: (snapshot: RadiologyTranscriptSnapshot) => void;
  onError?: (message: string) => void;
  source?: AudioSource;
  mode?: RadiologyRecordingMode;
};

const radiologyConfig: UseRecordingConfig = {
  model: "stt-rt-v4",
  language_hints: ["pt"],
  language_hints_strict: true,
  enable_endpoint_detection: true,
  max_endpoint_delay_ms: 1200,
  context: radiologyContext
};

const generalConfig: UseRecordingConfig = {
  model: "stt-rt-v4",
  language_hints: ["pt"],
  language_hints_strict: true,
  enable_endpoint_detection: true,
  max_endpoint_delay_ms: 1200
};

export function useRadiologyRecording(options?: UseRadiologyRecordingOptions): UseRecordingReturn {
  const onSnapshot = options?.onSnapshot;
  const onError = options?.onError;
  const mode: RadiologyRecordingMode = options?.mode ?? "radiologia";
  const isGeneral = mode === "geral";

  const baseConfig = isGeneral ? generalConfig : radiologyConfig;
  const recording = useRecording({
    ...baseConfig,
    ...(options?.source ? { source: options.source } : {})
  });

  useEffect(() => {
    const finalTextRaw = recording.finalText ?? "";
    const partialTextRaw = recording.partialText ?? "";
    const textRaw = recording.text ?? "";
    const isStopped = recording.state === "stopped";
    const finalTextMedical = isGeneral
      ? finalTextRaw
      : isStopped
        ? finalizeMedicalDictationPtBr(finalTextRaw)
        : normalizeMedicalDictationPtBrRealtime(finalTextRaw);
    const partialTextMedical = isGeneral
      ? partialTextRaw
      : normalizeMedicalDictationPtBrRealtime(partialTextRaw);
    const textMedical = isGeneral
      ? textRaw
      : isStopped
        ? finalizeMedicalDictationPtBr(textRaw)
        : normalizeMedicalDictationPtBrRealtime(textRaw);
    const finalTextWithBr = isGeneral ? finalTextMedical : medicalDictationTextToBrText(finalTextMedical);
    const partialTextWithBr = isGeneral ? partialTextMedical : medicalDictationTextToBrText(partialTextMedical);
    const textWithBr = isGeneral ? textMedical : medicalDictationTextToBrText(textMedical);
    const finalTextQuillHtml = isGeneral ? finalTextMedical : medicalDictationTextToQuillHtml(finalTextMedical);
    const partialTextQuillHtml = isGeneral ? partialTextMedical : medicalDictationTextToQuillHtml(partialTextMedical);
    const textQuillHtml = isGeneral ? textMedical : medicalDictationTextToQuillHtml(textMedical);

    onSnapshot?.({
      partialTextLive: partialTextRaw,
      finalTextLive: finalTextRaw,
      liveText: `${finalTextRaw}${partialTextRaw}`,
      finalTextRaw,
      finalTextMedical,
      finalTextWithBr,
      partialTextRaw,
      partialTextMedical,
      partialTextWithBr,
      textRaw,
      textMedical,
      textWithBr,
      finalTextQuillHtml,
      partialTextQuillHtml,
      textQuillHtml,
      finalText: finalTextMedical,
      partialText: partialTextMedical,
      text: textMedical,
      state: recording.state ?? "idle"
    });
  }, [onSnapshot, recording.finalText, recording.partialText, recording.state, recording.text]);

  useEffect(() => {
    if (recording.error) {
      const message = recording.error instanceof Error ? recording.error.message : String(recording.error);
      onError?.(message);
    }
  }, [onError, recording.error]);

  return recording;
}
