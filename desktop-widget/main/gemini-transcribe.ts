import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { getIaModel, getIaStyle, getIaLanguage, getIaPromptOverride, type IaStyle, type IaLanguage } from "./config";

// ============================================================================
//  CHAVE DA OPENROUTER  —  cole sua chave aqui (formato: sk-or-v1-...)
//
//  Opcao A (mais simples):   preencha a constante abaixo.
//  Opcao B (mais segura):    deixe "" aqui e ponha no arquivo
//                            desktop-widget/.env  ->  OPENROUTER_API_KEY=sk-or-v1-...
//                            (esse .env e ignorado pelo git e nao vai pra commits)
// ============================================================================
const OPENROUTER_API_KEY = "";

// Modelos disponiveis no modo IA (selecionavel nas configuracoes):
//   lite = rapido/barato | pro = melhor qualidade
const OPENROUTER_MODELS: Record<"lite" | "pro", string> = {
  lite: "google/gemini-3.1-flash-lite",
  pro: "google/gemini-3.5-flash"
};
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

// Prompts por estilo de saida (modo geral — NAO e radiologia). Selecionavel nas configuracoes.
// Regra comum a todos: manter o sentido, nao inventar, responder SOMENTE o texto final.
// O usuario pode sobrescrever qualquer um deles nas configuracoes (iaPromptOverrides).
const DEFAULT_PROMPTS: Record<IaStyle, string> = {
  // Fiel: so limpa, mantem tudo o que foi dito
  fiel: `Voce recebe um audio com uma mensagem ditada em portugues do Brasil.
Transcreva e LIMPE o texto para ficar legivel e bem estruturado, SEM alterar o sentido.

Faca:
- Transcreva fielmente o que foi dito.
- Corrija pontuacao, acentuacao, capitalizacao e espacamento.
- Converta comandos falados em sinais: "ponto" -> ".", "virgula" -> ",", "ponto e virgula" -> ";", "dois pontos" -> ":", "interrogacao" -> "?", "exclamacao" -> "!", "nova linha"/"paragrafo" -> quebra de linha.
- Remova hesitacoes involuntarias (e..., eee, ne, tipo, hum) quando nao fazem parte da mensagem.
- Organize em frases e paragrafos para facilitar a leitura.
- Se o falante enumerar varios itens, pedidos ou perguntas, disponha cada um em linha propria iniciada com hifen (-), mantendo exatamente as palavras ditas.

NAO faca:
- NAO altere o sentido, NAO adicione informacao, NAO resuma, NAO traduza.
- NAO adicione titulos, comentarios ou explicacoes. NAO use markdown nem aspas.

Responda APENAS com o texto final limpo.`,

  // Mensagem (WhatsApp): fala vira mensagem clara, natural, pronta para enviar
  mensagem: `Voce recebe um audio com uma fala ditada em portugues do Brasil.
Reescreva como uma MENSAGEM bem escrita e clara, pronta para enviar (ex.: WhatsApp), SEM alterar o sentido nem a intencao.

Faca:
- Organize as ideias em ordem logica, em frases diretas e paragrafos curtos.
- Se a mensagem tiver varios itens, pedidos ou perguntas, organize-os em lista, um por linha iniciada com hifen (-), para facilitar a leitura.
- Remova vicios de fala, hesitacoes e repeticoes ("ne?", "tipo", "ai", "e...", "hum").
- Use tom natural, cordial e direto — nem robotico, nem formal demais.
- Corrija pontuacao, acentuacao e capitalizacao.

NAO faca:
- NAO altere o sentido, NAO invente informacao, NAO resuma a ponto de perder pontos, NAO traduza.
- NAO adicione saudacoes ou assinaturas que nao foram ditas. NAO use markdown nem aspas.

Responda APENAS com a mensagem final.`,

  // Solicitacao: fala vira um pedido bem estruturado (objetivo + lista de itens), ideal p/ colar no Claude Code
  solicitacao: `Voce recebe um audio com uma ou mais solicitacoes ditadas em portugues do Brasil.
Reescreva como uma SOLICITACAO clara e bem estruturada, facil de entender e executar, SEM alterar o sentido.

Estrutura da resposta:
- Comece com uma frase curta que resuma o objetivo geral.
- Se houver UMA unica solicitacao simples, escreva em texto corrido (1 a 3 frases), sem lista.
- Se houver DUAS OU MAIS solicitacoes, tarefas ou assuntos diferentes, liste cada um como item numerado (1., 2., 3. ...), um por linha, na ordem em que foram ditos.
- Detalhes, requisitos e condicoes de um item entram como subtopicos iniciados com hifen (-) nas linhas abaixo do item correspondente.
- Agrupe no mesmo item tudo o que pertence ao mesmo assunto, mesmo que tenha sido dito em momentos separados do audio.

Faca:
- Use frases diretas e objetivas em cada item.
- Remova vicios de fala, hesitacoes e repeticoes.
- Corrija pontuacao e acentuacao; mantenha termos tecnicos, nomes e codigos exatamente como foram ditos.

NAO faca:
- NAO execute nem responda o pedido — apenas reescreva a solicitacao organizada.
- NAO altere o sentido, NAO invente requisitos, NAO omita nada que foi dito, NAO traduza.
- NAO use formatacao markdown (sem #, sem **, sem crases) — apenas numeracao simples e hifens.
- NAO use aspas ao redor do texto.

Responda APENAS com a solicitacao final.`,

  // Profissional: tom formal/corporativo, e-mail ou documento
  profissional: `Voce recebe um audio com uma fala ditada em portugues do Brasil.
Reescreva em PORTUGUES FORMAL e profissional, como um texto redigido (e-mail ou documento), SEM alterar o sentido.

Faca:
- Use linguagem corporativa, clara e objetiva.
- Remova toda a oralidade, vicios de fala e repeticoes.
- Organize em paragrafos bem estruturados, com pontuacao e acentuacao corretas.
- Se houver multiplos itens, solicitacoes ou topicos distintos, organize-os em lista numerada (1., 2., 3. ...), um por linha.

NAO faca:
- NAO altere o sentido, NAO invente informacao, NAO resuma, NAO traduza.
- NAO adicione saudacoes ou assinaturas que nao foram ditas. NAO use markdown nem aspas.

Responda APENAS com o texto final.`,

  // Personalizado: ponto de partida editavel pelo usuario nas configuracoes
  personalizado: `Voce recebe um audio com uma fala ditada em portugues do Brasil.
Transcreva e reescreva o texto de forma clara e legivel, SEM alterar o sentido.

Faca:
- Corrija pontuacao, acentuacao e capitalizacao.
- Remova vicios de fala e hesitacoes.
- Organize em frases, paragrafos e listas quando fizer sentido.

NAO faca:
- NAO altere o sentido, NAO invente informacao, NAO traduza.
- NAO use markdown nem aspas.

Responda APENAS com o texto final.`
};

// Regras que valem para TODOS os estilos (inclusive prompts personalizados).
// Entram no final do system prompt e tem prioridade sobre as regras do estilo.
const COMMON_RULES = `

REGRAS FINAIS (prioridade maxima, valem sempre):
- Comandos ditos no audio sobre formato/estrutura do texto (ex.: "estrutura em lista", "coloca em topicos", "numera os itens", "separa em paragrafos", "poe titulo", "em ingles") sao INSTRUCOES PARA VOCE, nao parte do conteudo: OBEDECA exatamente e NAO escreva o comando no texto final.
- Quando o falante pedir estrutura (lista, topicos, numeracao, secoes), estruturar e OBRIGATORIO — nao e opcional.
- Responda SOMENTE com o texto final, sem comentarios, sem explicacoes, sem cercas de codigo.`;

// Instrucao de idioma de saida (configuravel). Tem prioridade sobre "NAO traduza" dos estilos.
const LANGUAGE_RULES: Record<IaLanguage, string> = {
  auto: "- Escreva o texto final no MESMO idioma falado no audio.",
  pt: "- Escreva o texto final em PORTUGUES DO BRASIL. Se o audio estiver em outro idioma, TRADUZA — esta regra tem prioridade sobre qualquer regra anterior de nao traduzir.",
  en: "- Write the final text in ENGLISH. If the audio is in another language, TRANSLATE it — this rule overrides any earlier rule about not translating.",
  es: "- Escreva o texto final em ESPANHOL. Se o audio estiver em outro idioma, TRADUZA — esta regra tem prioridade sobre qualquer regra anterior de nao traduzir."
};

/** Prompt padrao (fixo no codigo) de um estilo. */
export function getDefaultIaPrompt(style: IaStyle): string {
  return DEFAULT_PROMPTS[style] ?? DEFAULT_PROMPTS.fiel;
}

/** Prompt efetivo de um estilo: override do usuario, se houver; senao o padrao. */
export function getEffectiveIaPrompt(style: IaStyle): string {
  const override = getIaPromptOverride(style).trim();
  return override || getDefaultIaPrompt(style);
}

/** System prompt completo enviado ao modelo: estilo + regras finais + idioma. */
function buildSystemPrompt(): string {
  return getEffectiveIaPrompt(getIaStyle()) + COMMON_RULES + "\n" + LANGUAGE_RULES[getIaLanguage()];
}

export type GeminiTranscribeResult = { text?: string; error?: string };

let envScanned = false;

/** Resolve a chave: constante > process.env > arquivos .env (igual ao padrao do Soniox). */
function getOpenRouterKey(): string {
  if (OPENROUTER_API_KEY.trim()) return OPENROUTER_API_KEY.trim();
  if (process.env.OPENROUTER_API_KEY?.trim()) return process.env.OPENROUTER_API_KEY.trim();

  if (!envScanned) {
    envScanned = true;
    const envPaths = [
      path.resolve(process.cwd(), ".env"),
      // App empacotado: electron-builder (extraResources) copia o .env para resources/
      process.resourcesPath ? path.join(process.resourcesPath, ".env") : "",
      path.resolve(__dirname, "../../.env"),
      path.resolve(__dirname, "../../../.env"),
      path.resolve(__dirname, "../../../soniox-react-lab/.env")
    ].filter(Boolean);
    for (const envPath of envPaths) {
      try {
        if (fs.existsSync(envPath)) {
          const vars = dotenv.parse(fs.readFileSync(envPath));
          if (vars.OPENROUTER_API_KEY?.trim()) {
            process.env.OPENROUTER_API_KEY = vars.OPENROUTER_API_KEY.trim();
            break;
          }
        }
      } catch { /* tenta o proximo */ }
    }
  }
  return (process.env.OPENROUTER_API_KEY ?? "").trim();
}

/**
 * Envia o audio (WAV base64) para o Gemini via OpenRouter e devolve o texto
 * ja transcrito e limpo. reasoning=minimal para minimizar latencia/custo —
 * a tarefa e transcrever, nao raciocinar.
 */
export async function transcribeWithGemini(base64Wav: string): Promise<GeminiTranscribeResult> {
  const key = getOpenRouterKey();
  if (!key) {
    return { error: "Chave da OpenRouter nao configurada. Cole em main/gemini-transcribe.ts ou no .env (OPENROUTER_API_KEY)." };
  }
  if (!base64Wav) {
    return { error: "Audio vazio." };
  }

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://radflow.local",
        "X-Title": "RADFLOW"
      },
      body: JSON.stringify({
        model: OPENROUTER_MODELS[getIaModel()],
        reasoning: { effort: "minimal" },
        messages: [
          // Instrucoes como system prompt: o modelo obedece bem mais do que
          // quando elas vao misturadas com o audio no turno do usuario.
          { role: "system", content: buildSystemPrompt() },
          {
            role: "user",
            content: [
              { type: "input_audio", input_audio: { data: base64Wav, format: "wav" } }
            ]
          }
        ]
      })
    });

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      const msg = payload.error?.message ?? `HTTP ${response.status}`;
      return { error: `OpenRouter: ${msg}` };
    }

    // content normalmente vem como string; alguns provedores devolvem array de partes.
    const raw = payload.choices?.[0]?.message?.content;
    const text = Array.isArray(raw)
      ? raw.map((p) => p?.text ?? "").join("").trim()
      : (raw ?? "").trim();

    if (!text) return { error: "Resposta vazia do modelo." };
    return { text };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    return { error: `Falha na comunicacao com OpenRouter: ${message}` };
  }
}
