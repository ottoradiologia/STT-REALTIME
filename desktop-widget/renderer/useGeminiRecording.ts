import { useCallback, useRef, useState } from "react";

export type GeminiRecordingState = "idle" | "recording" | "processing";

type UseGeminiRecordingOptions = {
  deviceId?: string;
  onError?: (message: string) => void;
};

type UseGeminiRecordingReturn = {
  state: GeminiRecordingState;
  /** Comeca a capturar o microfone (PCM em memoria). */
  start: () => Promise<void>;
  /** Para a captura, monta o WAV, envia ao Gemini e devolve o texto limpo. */
  stopAndProcess: () => Promise<string>;
  /** Para a captura e descarta o audio, sem chamar a API. */
  cancel: () => void;
};

// Limite de seguranca para nao montar um WAV gigantesco (10 min).
const MAX_SECONDS = 600;

/** Codifica Float32 mono em WAV PCM 16-bit. */
function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // tamanho do bloco fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // canais (mono)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate (sampleRate * canais * 2)
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits por amostra
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([view], { type: "audio/wav" });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1)); // remove "data:...;base64,"
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Gravacao "batch" para o modo IA: captura todo o audio localmente como WAV
 * (sem dependencias novas — ScriptProcessor + PCM manual) e, ao parar, envia
 * ao Gemini via OpenRouter (processo main) devolvendo o texto ja limpo.
 */
export function useGeminiRecording(options?: UseGeminiRecordingOptions): UseGeminiRecordingReturn {
  const [state, setState] = useState<GeminiRecordingState>("idle");
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(16000);
  const lengthRef = useRef(0);

  const cleanup = useCallback(() => {
    try { processorRef.current?.disconnect(); } catch { /* ignore */ }
    try { sourceRef.current?.disconnect(); } catch { /* ignore */ }
    try { void ctxRef.current?.close(); } catch { /* ignore */ }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    processorRef.current = null;
    sourceRef.current = null;
    ctxRef.current = null;
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    chunksRef.current = [];
    lengthRef.current = 0;

    const baseAudio: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1
    };
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: options?.deviceId ? { ...baseAudio, deviceId: { exact: options.deviceId } } : baseAudio
    });
    streamRef.current = stream;

    // Pede 16 kHz; se o browser ignorar, gravamos no sampleRate real (lido abaixo).
    const ctx = new AudioContext({ sampleRate: 16000 });
    ctxRef.current = ctx;
    sampleRateRef.current = ctx.sampleRate;

    const source = ctx.createMediaStreamSource(stream);
    sourceRef.current = source;
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;

    const maxSamples = MAX_SECONDS * ctx.sampleRate;
    processor.onaudioprocess = (e) => {
      if (lengthRef.current >= maxSamples) return;
      const input = e.inputBuffer.getChannelData(0);
      chunksRef.current.push(new Float32Array(input));
      lengthRef.current += input.length;
    };

    source.connect(processor);
    processor.connect(ctx.destination);
    setState("recording");
  }, [options?.deviceId]);

  const stopAndProcess = useCallback(async (): Promise<string> => {
    const chunks = chunksRef.current;
    const total = lengthRef.current;
    const sampleRate = sampleRateRef.current;
    cleanup();
    chunksRef.current = [];
    lengthRef.current = 0;

    if (total === 0) {
      setState("idle");
      return "";
    }

    const merged = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    setState("processing");
    try {
      const wav = encodeWav(merged, sampleRate);
      const base64 = await blobToBase64(wav);
      const result = await window.widgetBridge.transcribeAudio(base64);
      setState("idle");
      if (result.error) {
        options?.onError?.(result.error);
        return "";
      }
      return result.text ?? "";
    } catch (err) {
      setState("idle");
      options?.onError?.(err instanceof Error ? err.message : "Erro ao processar audio.");
      return "";
    }
  }, [cleanup, options]);

  const cancel = useCallback(() => {
    cleanup();
    chunksRef.current = [];
    lengthRef.current = 0;
    setState("idle");
  }, [cleanup]);

  return { state, start, stopAndProcess, cancel };
}
