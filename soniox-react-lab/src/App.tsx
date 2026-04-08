import { useCallback, useRef, useState } from "react";
import ReactQuill from "react-quill";
import { SonioxRealtimeRadiology, type RadiologyTranscriptSnapshot } from "./components/soniox";
import "react-quill/dist/quill.snow.css";

export default function App() {
  const [lastSnapshot, setLastSnapshot] = useState<RadiologyTranscriptSnapshot | null>(null);
  const [lastError, setLastError] = useState<string>("");
  const [editorHtml, setEditorHtml] = useState<string>("");
  const paragraphDebugRef = useRef<string>("");

  const handleSnapshot = useCallback((snapshot: RadiologyTranscriptSnapshot) => {
    setLastSnapshot(snapshot);
    const syncText = snapshot.state === "recording" ? snapshot.textQuillHtml : snapshot.finalTextQuillHtml;
    setEditorHtml(syncText);

    const rawCombined = `${snapshot.finalTextRaw} ${snapshot.partialTextRaw}`.trim();
    const hasRawParagraphCommand = /\b(?:ponto\s+)?par[aá]grafo+\b/i.test(rawCombined);
    const hasNormalizedBreak = /\n{2,}/.test(snapshot.textMedical);
    const hasHtmlParagraph = /<\/p>\s*<p>/i.test(syncText);
    const signature = [
      snapshot.state,
      hasRawParagraphCommand ? "raw:1" : "raw:0",
      hasNormalizedBreak ? "norm:1" : "norm:0",
      hasHtmlParagraph ? "html:1" : "html:0",
      rawCombined.slice(-120),
      snapshot.textMedical.slice(-120)
    ].join("|");

    if (signature !== paragraphDebugRef.current) {
      paragraphDebugRef.current = signature;
      if (hasRawParagraphCommand || hasNormalizedBreak || hasHtmlParagraph || snapshot.state === "stopped") {
        console.groupCollapsed(
          `[ParagraphDebug] state=${snapshot.state} raw=${hasRawParagraphCommand} normalized=${hasNormalizedBreak} html=${hasHtmlParagraph}`
        );
        console.log("rawCombined:", rawCombined);
        console.log("textMedical:", snapshot.textMedical);
        console.log("textQuillHtml:", snapshot.textQuillHtml);
        console.groupEnd();
      }
    }
  }, []);

  const handleError = useCallback((message: string) => {
    setLastError(message);
  }, []);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", fontFamily: "Arial, sans-serif", padding: 20 }}>
      <h1>Soniox React Lab</h1>
      <p>
        Ambiente de teste para reconhecimento em tempo real, em portugues (pt-BR), com contexto inicial de
        radiologia.
      </p>

      <SonioxRealtimeRadiology
        uiMode="medical"
        viewMode="medical"
        onSnapshot={handleSnapshot}
        onError={handleError}
      />

      <section style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>Editor de laudo (Quill)</h3>
        <p style={{ marginTop: 0 }}>
          Fluxo clinico de teste: o medico usa o microfone e o texto tratado entra automaticamente no editor.
        </p>
        {lastSnapshot?.state === "recording" && !lastSnapshot?.finalTextMedical ? (
          <p style={{ marginTop: 0, color: "#555" }}>
            Ouvindo... primeira transcricao aparecera em instantes.
          </p>
        ) : null}
        <ReactQuill
          theme="snow"
          value={editorHtml}
          onChange={setEditorHtml}
          placeholder="Texto de laudo radiologico..."
        />
        {lastError ? (
          <p style={{ color: "crimson", marginBottom: 0 }}>
            <strong>Ultimo erro:</strong> {lastError}
          </p>
        ) : null}
      </section>
    </main>
  );
}
