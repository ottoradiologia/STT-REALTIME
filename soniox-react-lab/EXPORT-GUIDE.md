# Guia de Exportação — Componente STT Radiologia pt-BR

Guia completo para integrar o componente de reconhecimento de voz com normalização de ditado médico em outro projeto React.

---

## 1. Visão geral

Este componente fornece **reconhecimento de voz em tempo real** otimizado para **laudos radiológicos em pt-BR**. Ele:

- Conecta ao Soniox STT via WebSocket (modelo `stt-rt-v4`)
- Converte comandos de voz em pontuação (ex: falar "ponto" insere `.`)
- Remove pontuação automática indesejada da API
- Normaliza termos médicos, medidas e capitalização
- Exporta texto em múltiplos formatos (plain text, HTML, Quill HTML)

---

## 2. Arquivos para copiar

Copie a pasta inteira `src/components/soniox/` para o projeto destino:

```
src/components/soniox/
├── punctuation.ts               # Pipeline de normalização (núcleo)
├── radiologyContext.ts           # Vocabulário médico (678 termos) + instruções API
├── useRadiologyRecording.ts     # Hook React que encapsula @soniox/react
├── SonioxRealtimeRadiology.tsx  # Componente de UI (opcional — só se quiser a UI pronta)
└── index.ts                     # Barrel exports
```

### O que cada arquivo faz

| Arquivo | Função | Obrigatório? |
|---------|--------|-------------|
| `punctuation.ts` | Pipeline de 8 etapas que transforma texto bruto da API em ditado médico formatado | Sim |
| `radiologyContext.ts` | Vocabulário + instruções enviados ao Soniox para melhorar reconhecimento | Sim |
| `useRadiologyRecording.ts` | Hook que conecta ao Soniox, aplica normalização e emite snapshots | Sim |
| `SonioxRealtimeRadiology.tsx` | UI com controles de gravação e exibição de texto (modos full/medical) | Opcional |
| `index.ts` | Re-exporta tudo para import limpo | Sim |

---

## 3. Dependências necessárias

```bash
npm install @soniox/react @soniox/client
```

Se usar o componente de UI com editor:
```bash
npm install react-quill quill
```

Para o backend de API key:
```bash
npm install express cors dotenv
```

---

## 4. Setup do SonioxProvider

O Soniox exige um `SonioxProvider` na raiz da aplicação. Ele precisa de uma função async que retorna a API key.

```tsx
// main.tsx ou App.tsx
import { SonioxProvider } from "@soniox/react";

let apiKeyPromise: Promise<string> | null = null;

async function fetchApiKey(): Promise<string> {
  if (!apiKeyPromise) {
    apiKeyPromise = fetch("/api/soniox-api-key")
      .then(async (res) => {
        if (!res.ok) throw new Error("Falha ao obter chave Soniox.");
        const data = (await res.json()) as { api_key: string };
        return data.api_key;
      })
      .catch((err) => {
        apiKeyPromise = null;
        throw err;
      });
  }
  return apiKeyPromise;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <SonioxProvider apiKey={fetchApiKey}>
    <App />
  </SonioxProvider>
);
```

---

## 5. Backend necessário

O backend serve a API key do Soniox para o frontend. **Nunca exponha a API key no código do cliente.**

### Endpoint de desenvolvimento — `GET /api/soniox-api-key`

Retorna a key estática do `.env`:

```ts
app.get("/api/soniox-api-key", (_req, res) => {
  const apiKey = process.env.SONIOX_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "SONIOX_API_KEY não configurada." });
    return;
  }
  res.json({ api_key: apiKey });
});
```

### Endpoint de produção — `POST /api/temporary-key`

Cria chaves temporárias (30–3600 segundos) via API do Soniox:

```ts
app.post("/api/temporary-key", async (req, res) => {
  const apiKey = process.env.SONIOX_API_KEY;
  const apiBase = process.env.SONIOX_API_BASE ?? "https://api.soniox.com";
  const expiresInSeconds = req.body?.expiresInSeconds ?? 90;

  const response = await fetch(`${apiBase}/v1/auth/temporary-api-key`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      usage_type: "transcribe_websocket",
      expires_in_seconds: expiresInSeconds
    })
  });

  const payload = await response.json();
  res.json({ api_key: payload.api_key, expires_at: payload.expires_at });
});
```

### Variáveis de ambiente (`.env`)

```
SONIOX_API_KEY=sua_chave_aqui
SONIOX_API_BASE=https://api.soniox.com
PORT=8787
```

---

## 6. Como usar o hook

### Uso básico

```tsx
import { useRadiologyRecording, type RadiologyTranscriptSnapshot } from "./components/soniox";

function MeuComponente() {
  const [texto, setTexto] = useState("");

  const recording = useRadiologyRecording({
    onSnapshot: (snapshot: RadiologyTranscriptSnapshot) => {
      // Durante gravação: inclui texto parcial para feedback em tempo real
      if (snapshot.state === "recording") {
        setTexto(snapshot.textMedical);
      } else {
        // Parado: usa só texto final (com regras de finalização aplicadas)
        setTexto(snapshot.finalTextMedical);
      }
    },
    onError: (msg) => console.error("Erro STT:", msg),
  });

  return (
    <div>
      <button onClick={() => recording.start()}>Iniciar</button>
      <button onClick={() => recording.stop()}>Parar</button>
      <button onClick={() => recording.clearTranscript()}>Limpar</button>
      <p>{texto}</p>
    </div>
  );
}
```

### Campos do `RadiologyTranscriptSnapshot`

| Campo | Descrição |
|-------|-----------|
| **`finalTextRaw`** | Texto final cru da API (sem tratamento) |
| **`partialTextRaw`** | Texto parcial cru (muda a cada frame de áudio) |
| **`textRaw`** | Final + parcial concatenados (cru) |
| **`finalTextMedical`** | Final com normalização médica completa |
| **`partialTextMedical`** | Parcial com normalização realtime |
| **`textMedical`** | Final + parcial normalizados |
| **`finalTextWithBr`** | Medical com `<br><br>` nos parágrafos |
| **`textWithBr`** | Medical + parcial com `<br><br>` |
| **`finalTextQuillHtml`** | Medical em HTML Quill (`<p>` tags) |
| **`textQuillHtml`** | Medical + parcial em HTML Quill |
| **`finalText`** | Alias → `finalTextMedical` |
| **`partialText`** | Alias → `partialTextMedical` |
| **`text`** | Alias → `textMedical` |
| **`state`** | `"idle"` · `"recording"` · `"paused"` · `"stopped"` |

### Controles do `recording`

```ts
recording.start()           // Inicia gravação
recording.stop()            // Para gravação
recording.pause()           // Pausa (mantém conexão)
recording.resume()          // Retoma
recording.finalize()        // Força endpoint (finaliza segmento atual)
recording.clearTranscript() // Limpa todo o texto
recording.isActive          // true se gravando ou pausado
recording.isRecording       // true se gravando (não pausado)
recording.isPaused          // true se pausado
recording.state             // Estado atual
recording.error             // Erro, se houver
```

---

## 7. Configuração Soniox

O hook configura o Soniox com:

```ts
{
  model: "stt-rt-v4",              // Modelo real-time v4
  language_hints: ["pt"],          // Português
  language_hints_strict: true,     // Forçar português
  enable_endpoint_detection: true, // Detectar fim de frase por pausa
  max_endpoint_delay_ms: 1200,     // Pausa de 1.2s = fim de frase
  context: radiologyContext        // 678 termos médicos + instruções
}
```

A instrução principal enviada ao Soniox:
> "Conversation is in pt-BR. Output transcription only in pt-BR. Use dictated punctuation commands only (ponto, virgula, dois pontos, ponto e virgula, paragrafo) and avoid adding extra automatic punctuation."

**Nota:** A API nem sempre obedece essa instrução — o pipeline de normalização existe justamente para limpar a pontuação automática que escapa.

---

## 8. Comandos de voz reconhecidos

### Pontuação

| Comando falado | Resultado | Variantes aceitas |
|---------------|-----------|-------------------|
| "ponto" | `.` | "ponto final" |
| "vírgula" | `,` | "virgula" |
| "dois pontos" | `:` | |
| "ponto e vírgula" | `;` | "ponto e virgula" |
| "interrogação" | `?` | "ponto de interrogação", "ponto de interrogacao" |
| "exclamação" | `!` | "ponto de exclamação", "ponto de exclamacao" |
| "parágrafo" | `.\n\n` (quebra de parágrafo) | "paragrafo", símbolo `§` |
| "ponto parágrafo" | `.\n\n` | "ponto §" |
| "abre parêntese" | `(` | "abre parentese" |
| "fecha parêntese" | `)` | "fecha parentese" |
| "hífen" | `-` | "hifen" |

### Comportamento especial

- Se já houver pontuação antes de "parágrafo", o ponto extra é omitido (evita `..`)
- Pontuação automática da API antes de qualquer comando falado é removida automaticamente
- O símbolo `§` (que a API às vezes retorna em vez da palavra "parágrafo") é tratado como parágrafo

---

## 9. Pipeline de normalização — 8 etapas

O texto passa por estas etapas em ordem:

### Etapa 1 — `injectSpokenPunctuationTokens()`
Converte comandos falados em tokens internos (`__SPK_DOT__`, `__SPK_COMMA__`, etc.). Isso protege a pontuação falada de ser removida nas etapas seguintes.

Também converte `§` em token de parágrafo e `hífen` em `-`.

Remove pontuação automática da API que ficou grudada antes de tokens.

### Etapa 2 — `applyCommonMedicalCleanup()`
- Remove pontuação duplicada (`..`, `,,`, `.:`)
- Corrige referências vertebrais: `L4. L5` → `L4-L5`
- Normaliza preposição "De" → "de" no meio de frase
- Corrige "apresenta se." → "apresenta-se"
- Converte dimensões: "por" → "x" (ex: `4,2 por 3,1 cm` → `4,2 x 3,1 cm`)
- Tolera pontuação automática entre medidas (pausas: `4,2 por. 3,1 cm` funciona)
- Formata decimais separados: `1 5 mm` → `1,5 mm`
- Converte unidades faladas: "milímetros" → "mm", "centímetros cúbicos" → "cm3"
- Normaliza termos: `t 2` → `T2`, `flair` → `FLAIR`, `dwi` → `DWI`, `adc` → `ADC`, `swi` → `SWI`
- Normaliza escalas/nomes: `fazekas` → `Fazekas`, `koedam` → `Koedam`, `erica` → `ERICA`, `mta` → `MTA`

### Etapa 3 — `mergeAutoPauseDots()`
Etapa mais agressiva — remove TODA pontuação automática da API:
- Remove todos os `.` automáticos e junta frases (`"algo. Mais"` → `"algo mais"`)
- Remove todos os `?` automáticos
- Remove todas as `,` automáticas (protegendo decimais: `1,5` preservado)
- **Lowercase mid-sentence**: Capitalização automática da API em início de segmento é convertida para minúscula. Ex: `"cm Apresentando"` → `"cm apresentando"`. Acrônimos (T2, FLAIR, ADC) são preservados porque o regex só casa Maiúscula+minúscula.

### Etapa 4 — `materializeSpokenPunctuationTokens()`
Converte tokens de volta em pontuação real. Se já houver pontuação antes de um token de parágrafo, omite o ponto extra.

### Etapa 5 — `normalizeLayout()`
Ajusta espaçamento: múltiplos espaços → 1, limita newlines a 2, remove espaço antes de pontuação, adiciona espaço depois. Usa `[ \t]` (horizontal whitespace) para nunca destruir `\n\n` de parágrafos.

### Etapa 6 — `fixConnectorsAndArtifacts()`
Corrige conectores portugueses que ficaram com pontuação errada:
- `"de. Mais"` → `"de mais"` (para: de/da/do/das/dos/e/em/na/no/nas/nos)
- `"compressão. Radicular"` → `"compressão radicular"`
- Remove pontuação órfã em início/fim de parágrafo

### Etapa 7 — Fallback parágrafo
Captura qualquer "parágrafo" ou `§` que tenha escapado da tokenização e converte em `.\n\n`.

### Etapa 8 — `finalizeParagraphs()`
- Separa texto em parágrafos
- Remove pontuação no início de parágrafo
- **Deduplicação**: remove frases repetidas consecutivas (case insensitive)
- Capitaliza início de parágrafos e início de frases após `.!?`
- **Minúscula após `:`** — convenção médica: `"Achados: Presença"` → `"Achados: presença"`

---

## 10. Regras de capitalização

| Contexto | Comportamento | Exemplo |
|----------|--------------|---------|
| Início de parágrafo | Maiúscula | `"achados..."` → `"Achados..."` |
| Após `.` `!` `?` | Maiúscula | `"algo. achados"` → `"algo. Achados"` |
| Após `:` | **Minúscula** | `"Achados: Presença"` → `"Achados: presença"` |
| Mid-sentence (auto-API) | Minúscula | `"cm Apresentando"` → `"cm apresentando"` |
| Acrônimos (T1, T2, FLAIR, DWI, ADC, SWI, ERICA, MTA) | Preservados sempre | |
| Nomes próprios (Fazekas, Koedam) | Preservados sempre | |

---

## 11. Regras de medidas e dimensões

| Ditado | Resultado |
|--------|-----------|
| `4,2 por 3,1 por 6,9 cm` | `4,2 x 3,1 x 6,9 cm` |
| `4,2 por 3,1 cm` | `4,2 x 3,1 cm` |
| `4 por 3 por 7 cm` | `4 x 3 x 7 cm` |
| `1 5 mm` | `1,5 mm` |
| `4,2 por. 3,1 cm` (com pausa) | `4,2 x 3,1 cm` |
| `milímetros` | `mm` |
| `centímetros` | `cm` |
| `milímetros cúbicos` | `mm3` |
| `centímetros cúbicos` | `cm3` |
| `1, 5` (espaço no decimal) | `1,5` |

---

## 12. Regras de finalização (só quando para a gravação)

Aplicadas por `finalizeMedicalDictationPtBr()` — só rodam quando `recording.state === "stopped"`:

| Padrão no texto | Transformação | Motivo |
|----------------|--------------|--------|
| `, sem ...` | `. Sem ...` | "Sem" geralmente inicia nova observação |
| `, não há ...` | `. Não há ...` | Padrão comum de laudo radiológico |
| `, observa-se ...` | `. Observa-se ...` | Início de nova observação clínica |
| Texto não termina com `.!?` | Adiciona `.` | Garantir que o laudo termina com ponto |

---

## 13. Funções exportadas

```ts
// Hook principal
useRadiologyRecording(options?)  → UseRecordingReturn

// Normalização — usar diretamente se precisar normalizar texto fora do hook
normalizeMedicalDictationPtBrRealtime(input: string) → string  // Durante gravação
finalizeMedicalDictationPtBr(input: string) → string            // Ao parar
normalizeMedicalDictationPtBr(input: string) → string           // Alias do realtime

// Conversão para HTML
medicalDictationTextToBrText(input: string) → string     // "Frase.\n\nFrase." → "Frase.<br><br>Frase."
medicalDictationTextToQuillHtml(input: string) → string  // "Frase.\n\nFrase." → "<p>Frase.</p><p>Frase.</p>"

// Tipos
RadiologyTranscriptSnapshot  // Tipo do snapshot emitido pelo hook
UseRadiologyRecordingOptions // Tipo das opções do hook
```

---

## 14. Exemplo completo — Integração com editor Quill

```tsx
import { useState } from "react";
import ReactQuill from "react-quill";
import {
  useRadiologyRecording,
  medicalDictationTextToQuillHtml,
  type RadiologyTranscriptSnapshot
} from "./components/soniox";

function LaudoEditor() {
  const [editorHtml, setEditorHtml] = useState("<p><br></p>");

  const recording = useRadiologyRecording({
    onSnapshot: (snap: RadiologyTranscriptSnapshot) => {
      const texto = snap.state === "recording"
        ? snap.textMedical       // Inclui parcial para feedback em tempo real
        : snap.finalTextMedical; // Só confirmado quando parado
      setEditorHtml(medicalDictationTextToQuillHtml(texto));
    }
  });

  return (
    <div>
      <button onClick={() => recording.isActive ? recording.stop() : recording.start()}>
        {recording.isActive ? "Parar" : "Ditar"}
      </button>
      <ReactQuill value={editorHtml} onChange={setEditorHtml} />
    </div>
  );
}
```

---

## 15. Checklist de migração

- [ ] Copiar pasta `src/components/soniox/` para o projeto
- [ ] Instalar `@soniox/react` e `@soniox/client`
- [ ] Configurar `SonioxProvider` na raiz da app
- [ ] Criar endpoint backend para servir API key
- [ ] Configurar `.env` com `SONIOX_API_KEY`
- [ ] Usar `useRadiologyRecording` no componente de ditado
- [ ] Testar ditando com comandos de pontuação
- [ ] Em produção: trocar para endpoint de chave temporária
