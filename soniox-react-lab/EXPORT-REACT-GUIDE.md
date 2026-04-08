# Export Guide - Soniox Radiology Module

This document consolidates what was implemented in `soniox-react-lab` so the same module can be moved to another React project safely.

## What Was Built

- Real-time STT integration with Soniox using React hooks (`@soniox/react`).
- PT-BR radiology context with domain-specific `terms`.
- Two transcript modes:
  - `raw`: original Soniox output.
  - `medical`: post-processed medical dictation output.
- Quill editor integration for report editing.
- Dictation normalization with spoken punctuation rules and pause-merge behavior.

## Core Files To Reuse

Copy these files to the target project:

- `src/components/soniox/SonioxRealtimeRadiology.tsx`
- `src/components/soniox/useRadiologyRecording.ts`
- `src/components/soniox/radiologyContext.ts`
- `src/components/soniox/punctuation.ts`
- `src/components/soniox/index.ts`

If you also want the same demo/editor screen:

- `src/App.tsx`

## Runtime Behavior Implemented

### Recognition

- Model: `stt-rt-v4`
- Language hint: `pt`
- `language_hints_strict: true`
- `enable_endpoint_detection: true`
- `max_endpoint_delay_ms: 1200`

### Context

- `context.general` includes language and instruction bias for PT-BR output.
- `context.terms` includes radiology vocabulary and spine-level terms.

### Dictation Punctuation Rules

Implemented in `punctuation.ts`:

- Spoken commands are converted:
  - `ponto`, `virgula`, `dois pontos`, `ponto e virgula`, `paragrafo`, `ponto paragrafo`, `interrogacao`, `exclamacao`.
- Automatic punctuation from short pauses is reduced:
  - during recording, short pause boundaries are merged.
- Final period policy:
  - while recording: no forced final period.
  - on stop: add final period only if missing.
- Cleanup rules:
  - remove artifacts like `. .`, `, .`, `: ,`.
  - normalize decimal spacing (`0, 4` -> `0,4`).
  - keep formatting for medical terms and common radiology patterns.

## Provider-Agnostic STT Output Contract (Azure/Soniox)

The hook callback payload is designed to be compatible with common real-time STT UI patterns:

- `partialTextLive`: provisional text (changes frequently).
- `finalTextLive`: confirmed incremental text from provider.
- `liveText`: concatenation for simple live rendering (`final + partial`).
- `finalText`: normalized final plain text.
- `finalTextWithBr`: normalized final text with paragraph breaks as `<br><br>`.
- `state`: recording lifecycle state.

Recommended usage:

- Live transcript area: use `liveText`.
- Editor integration in live mode: use `finalText` (or provider-specific live equivalent) during `recording`.
- External export: use `finalTextWithBr` for editor-ready paragraph breaks.

## Clinical UI Simulation (Mic + Editor)

The lab now supports a minimal clinical simulation:

- A single microphone control (`Iniciar microfone` / `Parar microfone`).
- Quill as the primary report editor surface.
- Text flows into the editor continuously while recording.
- On stop, finalization rules remain applied by the same normalization pipeline.

### Minimal React Pattern (same idea for other projects)

```tsx
import { useState } from "react";
import ReactQuill from "react-quill";
import { SonioxRealtimeRadiology, type RadiologyTranscriptSnapshot } from "./components/soniox";
import { medicalDictationTextToQuillHtml } from "./components/soniox/punctuation";

export default function MedicalDictationScreen() {
  const [editorHtml, setEditorHtml] = useState("");

  function handleSnapshot(snapshot: RadiologyTranscriptSnapshot) {
    // Live update while recording, final text remains normalized on stop.
    setEditorHtml(medicalDictationTextToQuillHtml(snapshot.finalText));
  }

  return (
    <>
      <SonioxRealtimeRadiology uiMode="medical" viewMode="medical" onSnapshot={handleSnapshot} />
      <ReactQuill theme="snow" value={editorHtml} onChange={setEditorHtml} />
    </>
  );
}
```

### TinyMCE Mapping Example

```ts
// live preview + final export compatible payload
tinyMceEditor.setContent(snapshot.finalTextWithBr || "");
```

## Quill Integration Behavior

- In medical mode, editor receives paragraph HTML generated from normalized text.
- `ponto paragrafo` creates actual paragraph blocks in Quill.
- Clinical simulation mode keeps auto-sync live while recording.
- Stop still applies the finalization rules already defined in `finalizeMedicalDictationPtBr`.

## Backend Contract

Current local lab uses:

- `GET /api/soniox-api-key`

Returns:

```json
{ "api_key": "..." }
```

Production recommendation:

- Replace static key delivery with short-lived temporary keys.

## Required Dependencies

Frontend:

- `@soniox/react`
- `@soniox/client`
- `react-quill`
- `quill`

Backend:

- `express`
- `dotenv`
- `cors`

## Environment Variables

Required in backend `.env`:

- `SONIOX_API_KEY`
- `SONIOX_API_BASE` (optional, defaults to `https://api.soniox.com`)
- `PORT` (optional, default `8787`)

## Migration Checklist (Target React Project)

1. Install dependencies.
2. Copy files listed in **Core Files To Reuse**.
3. Wrap app with `SonioxProvider`.
4. Implement backend endpoint compatible with `/api/soniox-api-key` or adapt client fetch.
5. Verify microphone permissions and browser HTTPS requirements.
6. Validate two flows:
   - live recording (`recording`) with no pause-induced hard punctuation.
   - stop finalization (`stopped`) with final period enforcement.
7. Validate Quill paragraph behavior for `ponto paragrafo`.

## Known Trade-Offs

- Strict pause-merge improves dictation continuity but may occasionally join sentences that should stay split.
- Vocabulary lists should be tuned by exam type (e.g., neuro, coluna, abdome) for best recognition.
- Soniox documentation indicates context size limit; keep term lists within budget.

