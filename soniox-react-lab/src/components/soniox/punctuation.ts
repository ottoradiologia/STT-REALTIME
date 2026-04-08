import { applyJsonReplacements } from "./replacementEngine";

const TOKEN_DOT = "__SPK_DOT__";
const TOKEN_DOT_PARAGRAPH = "__SPK_DOT_PARAGRAPH__";
const TOKEN_COMMA = "__SPK_COMMA__";
const TOKEN_COLON = "__SPK_COLON__";
const TOKEN_SEMICOLON = "__SPK_SEMICOLON__";
const TOKEN_QUESTION = "__SPK_QUESTION__";
const TOKEN_EXCLAMATION = "__SPK_EXCLAMATION__";
const TOKEN_PARAGRAPH = "__SPK_PARAGRAPH__";
const TOKEN_OPEN_PAREN = "__SPK_OPEN_PAREN__";
const TOKEN_CLOSE_PAREN = "__SPK_CLOSE_PAREN__";
const TOKEN_DECIMAL_COMMA = "__DECIMAL_COMMA__";

function lowerFirst(text: string): string {
  if (!text) {
    return "";
  }
  return text[0].toLowerCase() + text.slice(1);
}

function upperFirst(text: string): string {
  if (!text) {
    return "";
  }
  return text[0].toUpperCase() + text.slice(1);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeParagraphMarkersForExport(input: string): string {
  return input
    .replace(/([.!?])\s*\.\s*(?=\n|$|\s)/g, "$1 ")
    .replace(/([.!?])\s*:\s*(?=\n|$|\s)/g, "$1 ")
    .replace(/([.!?])\s*(?:ponto\s+)?par[aá]grafo+\b\s*[:.]?/gi, "$1\n\n")
    .replace(/\b(?:ponto\s+)?par[aá]grafo+\b\s*[:.]?/gi, "\n\n")
    .replace(/([.!?])\s*§/g, "$1\n\n")
    .replace(/§/g, "\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const PROFANITY_PATTERNS: RegExp[] = [
  // --- Palavrões clássicos e variações ---
  /\bmerda\b/gi,
  /\bmerd\w*/gi,
  /\bporra\b/gi,
  /\bporr?a\b/gi,
  /\bcara(lho|lh[oa]s?)\b/gi,
  /\bcaralh?o\b/gi,
  /\bfod[aeiou]\w*/gi,
  /\bfode[r]?\b/gi,
  /\bfodid[oa]\b/gi,
  /\bfodas[se]?\b/gi,
  /\bput[ao]\b/gi,
  /\bputar[ia]\w*/gi,
  /\bputeir[oa]\b/gi,
  /\bputa\s+que\s+pariu\b/gi,
  /\bfilh[oa]\s+da\s+put[ao]\b/gi,
  /\bfilh[oa]\s+duma\s+put[ao]\b/gi,
  /\bdesgraç\w*/gi,
  /\barrombad[oa]\b/gi,
  /\bcuzã[oa]\b/gi,
  /\bcuz[aã]o\b/gi,
  /\bbucet[aão]\w*/gi,
  /\bcacet[ea]\w*/gi,
  /\bviad[oa]\b/gi,
  /\bviad[ãa]o\b/gi,

  // --- Ofensas pessoais / xingamentos ---
  /\bidiota\b/gi,
  /\bimbecil\b/gi,
  /\bcreting?\w*/gi,
  /\bbabaca\b/gi,
  /\botári[oa]\b/gi,
  /\bburr[oa]\b/gi,
  /\bbest[ao]\b/gi,
  /\bbesteira\b/gi,
  /\btroux[ao]\b/gi,
  /\bpanac[ao]\b/gi,
  /\bpaspalh[oa]\b/gi,
  /\bignorante\b/gi,
  /\bretardad[oa]\b/gi,
  /\babobad[oa]\b/gi,
  /\bmont?g[oó]l\w*/gi,
  /\bvagabund[oa]\b/gi,
  /\bcanalha\b/gi,
  /\bcafajeste\b/gi,
  /\bsafad[oa]\b/gi,
  /\bpilantra\b/gi,
  /\bm[aá]\s+car[aá]ter\b/gi,
  /\bmal[- ]?caráter\b/gi,
  /\bdescarad[oa]\b/gi,
  /\bcarad[eê]pau\b/gi,
  /\bcornud[oa]?\b/gi,
  /\bgalinha\b/gi,
  /\bvagal?\b/gi,
  /\bordinári[oa]\b/gi,
  /\bnojent[oa]\b/gi,
  /\bfedid[oa]\b/gi,
  /\bmaldito\b/gi,
  /\bmaldita\b/gi,
  /\bdesgraçad[oa]\b/gi,
  /\binfeliz\b/gi,
  /\bmiser[aá]vel\b/gi,
  /\blixo\b/gi,

  // --- Termos vulgares / sexuais ---
  /\bpint[oa]\b/gi,
  /\bpiroc[ao]\b/gi,
  /\bpau\b/gi,
  /\brola\b/gi,
  /\bpene\b/gi,
  /\bxox[oa]t[ao]\b/gi,
  /\bxan[ao]\b/gi,
  /\bgrelo\b/gi,
  /\bpepeq?u[ao]\b/gi,
  /\btoba\b/gi,
  /\brab[oa]\b/gi,
  /\bbund[ao]\b/gi,
  /\bbundud[ao]\b/gi,
  /\btransar?\b/gi,
  /\btrepada\b/gi,
  /\btrepar\b/gi,
  /\bpunhet[ao]\w*/gi,
  /\bbroquete\b/gi,
  /\bchupet[ao]\b/gi,
  /\bgoz\w*/gi,

  // --- Expressões e interjeições vulgares ---
  /\bpqp\b/gi,
  /\bvsf\b/gi,
  /\bvtnc\b/gi,
  /\btmnc\b/gi,
  /\bfdp\b/gi,
  /\bkct\b/gi,
  /\bctg\b/gi,
  /\bcaramb[ao]?\b/gi,
  /\bdiabo\b/gi,
  /\binferno\b/gi,
  /\bdroga\b/gi,
  /\bdanado\b/gi,
  /\bdesgram\w*/gi,
  /\bpora\b/gi,
  /\bputa\s+merda\b/gi,
  /\bque\s+merda\b/gi,
  /\bvai\s+se\s+f[ou]d[eê]\w*/gi,
  /\bvai\s+tomar\b/gi,
  /\bva\s+se\s+f[ou]d[eê]\w*/gi,
  /\btomar\s+no\s+c[uú]\b/gi,
  /\bno\s+c[uú]\b/gi,
  /\bna\s+bunda\b/gi,
  /\benfi[ae]\s+no\b/gi,
  /\benfiar\s+no\b/gi,
  /\bqu[eê]\s+se\s+dane\b/gi,
  /\bqu[eê]\s+se\s+foda\b/gi,
  /\bv[aá]\s+pro\s+inferno\b/gi,
  /\bv[aá]\s+pro\s+diabo\b/gi,
  /\bv[aá]\s+à\s+merda\b/gi,

  // --- Termos pejorativos / discriminatórios ---
  /\bbicha\b/gi,
  /\bbichona\b/gi,
  /\bveado\b/gi,
  /\bsapat[aã]o\b/gi,
  /\bmachorra\b/gi,
  /\btravec[oa]\b/gi,
  /\bgord[oa]\b/gi,
  /\bbaleia\b/gi,
  /\baleijad[oa]\b/gi,
  /\bpreguiços[oa]\b/gi,

  // --- Blasfêmias comuns ---
  /\bpor\s+deus\b/gi,
  /\bcruz\s+credo\b/gi,
];

function removeProfanity(input: string): string {
  let text = input;
  for (const pattern of PROFANITY_PATTERNS) {
    text = text.replace(pattern, "⚠️");
  }
  return text.replace(/\s{2,}/g, " ").trim();
}

function injectSpokenPunctuationTokens(input: string): string {
  let text = input
    .replace(/\bponto\s+par[aá]grafo+\b(?:\s*[:.,;!?§])?/gi, ` ${TOKEN_DOT_PARAGRAPH} `)
    .replace(/\bpar[aá]grafo+\b(?:\s*[:.,;!?§])?/gi, ` ${TOKEN_PARAGRAPH} `)
    .replace(/\bponto\s+§/gi, ` ${TOKEN_DOT_PARAGRAPH} `)
    .replace(/§/g, ` ${TOKEN_PARAGRAPH} `)
    .replace(/\bponto\s+e\s+v[ií]rgula\b/gi, ` ${TOKEN_SEMICOLON} `)
    .replace(/\bdois\s+pontos\b/gi, ` ${TOKEN_COLON} `)
    .replace(/\bv[ií]rgula\b/gi, ` ${TOKEN_COMMA} `)
    .replace(/\bponto\s+de\s+interroga[cç][aã]o\b/gi, ` ${TOKEN_QUESTION} `)
    .replace(/\binterroga[cç][aã]o\b/gi, ` ${TOKEN_QUESTION} `)
    .replace(/\bponto\s+de\s+exclama[cç][aã]o\b/gi, ` ${TOKEN_EXCLAMATION} `)
    .replace(/\bexclama[cç][aã]o\b/gi, ` ${TOKEN_EXCLAMATION} `)
    .replace(/\babre\s+par[eê]ntese\b/gi, ` ${TOKEN_OPEN_PAREN} `)
    .replace(/\bfecha\s+par[eê]ntese\b/gi, ` ${TOKEN_CLOSE_PAREN} `)
    .replace(/\bponto\s+final\b/gi, ` ${TOKEN_DOT} `)
    .replace(/\bponto\b/gi, ` ${TOKEN_DOT} `)
    .replace(/\bh[ií]fen\b/gi, "-");

  // If punctuation already exists before "ponto paragrafo", avoid duplicated dot.
  text = text.replace(
    new RegExp(`([.!?])\\s*${TOKEN_DOT_PARAGRAPH}`, "g"),
    `$1 ${TOKEN_PARAGRAPH}`
  );

  // Remove auto-punctuation the API inserted right before any spoken punctuation token.
  // Spoken punctuation is already tokenized, so literal [.,;:!?] here are always auto-inserted.
  text = text.replace(/[.,;:!?]\s*(__SPK_\w+__)/g, " $1");

  return text;
}

function applyCommonMedicalCleanup(input: string): string {
  return input
    .replace(/,\s*,+/g, ",")
    .replace(/,{2,}/g, ",")
    .replace(/([,.;:!?])\s*\1+/g, "$1")
    .replace(/:\s*,/g, ": ")
    .replace(/,\s*\./g, ".")
    .replace(/\.\s*,/g, ".")
    .replace(/;\s*\./g, ";")
    .replace(/\.\s*\./g, ".")
    .replace(/\bL(\d)\.\s*L(\d)\b/g, "L$1-L$2")
    .replace(/([A-Za-zÀ-ÿ0-9])\s+De\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/g, "$1 de $2")
    .replace(/([A-Za-zÀ-ÿ])\s+De\s+([a-zà-ÿ])/g, "$1 de $2")
    .replace(/\.\s+De\s+(\d{1,2}\/\d{1,2}\/\d{2,4})/g, " de $1")
    .replace(/\bsinais\.\s+De\s+([a-zà-ÿ])/gi, "sinais de $1")
    .replace(/\bapresenta\s+se\.\s+([A-ZÀ-Ý][a-zà-ÿ-]*)/g, (_m, word) => `apresenta-se ${lowerFirst(word)}`)
    .replace(/\bc[oó]rtico[\s-]*subcortical\b/gi, "corticossubcortical")
    // Dimensions with split decimals: "1 5 por 3 2 por 6 9 cm" → "1,5 x 3,2 x 6,9 cm"
    // [.,;:!?]? tolerates auto-punctuation the API inserts on pauses between measurements.
    .replace(
      /\b(\d)\s+(\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d)\s+(\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d)\s+(\d)\s*(mm|cm)\b/gi,
      "$1,$2 x $3,$4 x $5,$6 $7"
    )
    .replace(
      /\b(\d)\s+(\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d)\s+(\d)\s*(mm|cm)\b/gi,
      "$1,$2 x $3,$4 $5"
    )
    // Dimensions already formatted: "4,2 por. 3,2 por 6,9 cm" → "4,2 x 3,2 x 6,9 cm"
    .replace(
      /(\d[.,]\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d[.,]\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d[.,]\d)\s*(mm|cm)/gi,
      "$1 x $2 x $3 $4"
    )
    .replace(
      /(\d[.,]\d)\s*[.,;:!?]?\s*(?:por|x)\s*[.,;:!?]?\s*(\d[.,]\d)\s*(mm|cm)/gi,
      "$1 x $2 $3"
    )
    // Whole number dimensions: "4 por 3 por 7 cm" → "4 x 3 x 7 cm"
    .replace(
      /\b(\d+)\s*[.,;:!?]?\s*(?:por)\s*[.,;:!?]?\s*(\d+)\s*[.,;:!?]?\s*(?:por)\s*[.,;:!?]?\s*(\d+)\s*(mm|cm)/gi,
      "$1 x $2 x $3 $4"
    )
    .replace(
      /\b(\d+)\s*[.,;:!?]?\s*(?:por)\s*[.,;:!?]?\s*(\d+)\s*(mm|cm)/gi,
      "$1 x $2 $3"
    )
    .replace(/\b(\d)\s+(\d)\s*(mm|cm)\b/gi, "$1,$2 $3")
    .replace(/\bmil[ií]metros?\s+c[uú]bicos?\b/gi, "mm3")
    .replace(/\bcent[ií]metros?\s+c[uú]bicos?\b/gi, "cm3")
    .replace(/\bmil[ií]metros?\b/gi, "mm")
    .replace(/\bcent[ií]metros?\b/gi, "cm")
    .replace(/\bmil[ií]metro\s+c[uú]bico\b/gi, "mm3")
    .replace(/\bcent[ií]metro\s+c[uú]bico\b/gi, "cm3")
    .replace(/(\d),\s+(\d)/g, "$1,$2")
    .replace(/\bt\s*1\b/gi, "T1")
    .replace(/\bt\s*2\b/gi, "T2")
    .replace(/\bflair\b/gi, "FLAIR")
    .replace(/\bdwi\b/gi, "DWI")
    .replace(/\badc\b/gi, "ADC")
    .replace(/\bswi\b/gi, "SWI")
    .replace(/\berica\b/gi, "ERICA")
    .replace(/\bmta\b/gi, "MTA")
    .replace(/\bschmol\b/gi, "Schmörl")
    // STT phonetic misrecognition: "deste humor" / "des tumor" → "de Schmörl"
    .replace(/\bdest?e?\s+humor\b/gi, "de Schmörl")
    .replace(/\bdes\s+tumor\b/gi, "de Schmörl")
    // Vertebral levels separated by space: "l3 l4" / "L3 L4" → "L3-L4"
    .replace(/\b([cdlst])(\d{1,2})\s+([cdlst])(\d{1,2})\b/gi,
      (_m, a, n1, b, n2) => `${a.toUpperCase()}${n1}-${b.toUpperCase()}${n2}`)
    // Vertebral levels: always uppercase (C1-C7, D1-D12, T1-T12, L1-L5, S1-S2)
    .replace(/\b([cdlst])(\d{1,2})\s*-\s*([cdlst])(\d{1,2})\b/gi,
      (_m, a, n1, b, n2) => `${a.toUpperCase()}${n1}-${b.toUpperCase()}${n2}`)
    .replace(/\b([cdlst])(\d{1,2})\b/gi,
      (_m, letter, num) => `${letter.toUpperCase()}${num}`);
}

function mergeAutoPauseDots(input: string): string {
  let text = input;
  // Join pauses that created automatic period/question boundaries.
  text = text.replace(/\.\s+([A-Za-zÀ-ÿ])/g, (_m, letter) => ` ${lowerFirst(letter)}`);
  // Remove all non-dictated question marks from model output.
  text = text.replace(/\?/g, " ");
  // Preserve decimal comma before removing non-spoken commas from model output.
  text = text.replace(/(\d)\s*,\s*(\d)/g, `$1${TOKEN_DECIMAL_COMMA}$2`);
  // Remove commas from model output. Spoken commas are re-inserted from TOKEN_COMMA later.
  text = text.replace(/,/g, " ");
  text = text.replace(new RegExp(TOKEN_DECIMAL_COMMA, "g"), ",");
  // Keep decimal dots untouched by restoring common section/list patterns.
  text = text.replace(/\b([A-Za-z])\s+(\d)-\s*(\d)\b/g, "$1 $2-$3");
  // Lowercase mid-sentence capitals auto-inserted by the API at segment boundaries.
  // Matches: lowercase/digit + space + Capital followed by lowercase (excludes acronyms like T2, FLAIR, ADC).
  // Words after spoken-punctuation tokens (__SPK_*__) are safe because "_" is not in [a-zà-ÿ0-9].
  text = text.replace(/([a-zà-ÿ0-9])\s+([A-ZÀ-Ý])([a-zà-ÿ])/g,
    (_m, before, cap, rest) => `${before} ${cap.toLowerCase()}${rest}`);
  return text;
}

function materializeSpokenPunctuationTokens(input: string): string {
  return input
    // When paragraph tokens are preceded by sentence-ending punctuation, skip the extra dot.
    .replace(new RegExp(`([.!?])[ \\t]*${TOKEN_DOT_PARAGRAPH}[ \\t]*`, "g"), "$1\n\n")
    .replace(new RegExp(`([.!?])[ \\t]*${TOKEN_PARAGRAPH}[ \\t]*`, "g"), "$1\n\n")
    // General paragraph materialization (adds period).
    .replace(new RegExp(`\\s*${TOKEN_DOT_PARAGRAPH}\\s*`, "g"), ".\n\n")
    .replace(new RegExp(`\\s*${TOKEN_PARAGRAPH}\\s*`, "g"), ".\n\n")
    .replace(new RegExp(`\\s*${TOKEN_SEMICOLON}\\s*`, "g"), "; ")
    .replace(new RegExp(`\\s*${TOKEN_COLON}\\s*`, "g"), ": ")
    .replace(new RegExp(`\\s*${TOKEN_COMMA}\\s*`, "g"), ", ")
    .replace(new RegExp(`\\s*${TOKEN_QUESTION}\\s*`, "g"), "? ")
    .replace(new RegExp(`\\s*${TOKEN_EXCLAMATION}\\s*`, "g"), "! ")
    .replace(new RegExp(`\\s*${TOKEN_OPEN_PAREN}\\s*`, "g"), " ( ")
    .replace(new RegExp(`\\s*${TOKEN_CLOSE_PAREN}\\s*`, "g"), " ) ")
    .replace(new RegExp(`\\s*${TOKEN_DOT}\\s*`, "g"), ". ");
}

function normalizeLayout(input: string): string {
  return input
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    // Use [ \t]* (horizontal whitespace) instead of \s* to avoid consuming \n paragraph breaks.
    .replace(/([.!?])[ \t]*\.[ \t]*/g, "$1 ")
    .replace(/([.!?])[ \t]*:[ \t]*/g, "$1 ")
    .replace(/([.!?])[ \t]*,[ \t]*/g, "$1 ")
    .replace(/:[ \t]*:+/g, ":")
    .replace(/;[ \t]*;+/g, ";")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/([,.;:!?])([^\s\n])/g, "$1 $2")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\)\(/g, ") (");
}

function fixConnectorsAndArtifacts(input: string): string {
  let text = input;
  text = text.replace(/\b(de|da|do|das|dos|e|em|na|no|nas|nos)\.[ \t]+([A-ZÀ-Ý][^\s]*)/g, (_m, connector, next) => {
    return `${connector} ${lowerFirst(next)}`;
  });
  text = text.replace(/,[ \t]*(de|da|do|das|dos|e|em)\./gi, " $1");
  text = text.replace(/\.[ \t]*(de|da|do|das|dos|e|em)[ \t]+/gi, " $1 ");
  text = text.replace(/\bcompress[aã]o\.\s+Radicular\./gi, "compressao radicular.");
  text = text.replace(/\bcompress[aã]o\.\s+Foraminal\./gi, "compressao foraminal.");
  text = text.replace(/\bcompress[aã]o\.\s+Subcortical\./gi, "compressao subcortical.");
  // Remove dangling connector fragments introduced by segment boundaries.
  text = text.replace(/\(\s*(?:e|com|de)\.\s*\)\s*(?=$|\n\n)/gi, "");
  text = text.replace(/\s+(?:e|com|de)\.\s*(?=$|\n\n)/gi, "");
  text = text.replace(/\s+(?:e|com|de)\.\s+([A-ZÀ-Ý])/g, ". $1");
  text = text.replace(/(?:^|\n)\s*[.,;:!?]\s*(?=\n|$)/g, "");
  return text;
}

function finalizeParagraphs(input: string): string {
  const normalized = input
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n +/g, "\n")
    .replace(/ +\n/g, "\n")
    .replace(/(\d),\s+(\d)/g, "$1,$2")
    .trim();

  return normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.replace(/^[,.;:!?]+\s*/g, ""))
    .map((p) => {
      const sentenceParts = p.split(/(?<=[.!?])\s+/);
      const deduped: string[] = [];
      for (const part of sentenceParts) {
        const current = part.trim();
        if (!current) {
          continue;
        }
        const prev = deduped[deduped.length - 1];
        if (prev && prev.toLowerCase() === current.toLowerCase()) {
          continue;
        }
        deduped.push(current);
      }
      return deduped.join(" ");
    })
    .map((p) => upperFirst(p))
    .map((p) => p.replace(/([.!?]\s+)([a-zà-ÿ])/g, (_m, sep, letter) => `${sep}${letter.toUpperCase()}`))
    // After colon, force lowercase (medical convention: "Achados: presença de...")
    .map((p) => p.replace(/(:\s+)([A-ZÀ-Ý])([a-zà-ÿ])/g, (_m, sep, letter, rest) => `${sep}${letter.toLowerCase()}${rest}`))
    .join("\n\n");
}

export function normalizeMedicalDictationPtBrRealtime(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return "";
  }

  let text = removeProfanity(` ${trimmed} `);
  text = injectSpokenPunctuationTokens(text);
  text = applyCommonMedicalCleanup(text);
  text = applyJsonReplacements(text);
  text = mergeAutoPauseDots(text);
  text = materializeSpokenPunctuationTokens(text);
  text = normalizeLayout(text);
  text = fixConnectorsAndArtifacts(text);
  // Fallback for any literal "paragrafo" or § that escaped tokenization.
  text = text
    .replace(/\bponto\s+par[aá]grafo+\b[:.]?/gi, ".\n\n")
    .replace(/\bpar[aá]grafo+\b[:.]?/gi, ".\n\n")
    .replace(/\bponto\s+§/gi, ".\n\n")
    .replace(/§/g, ".\n\n");
  text = text
    .replace(/([.!?])[ \t]*\.[ \t]*/g, "$1 ")
    .replace(/([.!?])[ \t]*:[ \t]*/g, "$1 ")
    .replace(/([.!?])[ \t]+(?=\n\n)/g, "$1");
  text = finalizeParagraphs(text);
  return text;
}

export function finalizeMedicalDictationPtBr(input: string): string {
  let finalText = normalizeMedicalDictationPtBrRealtime(input);
  if (!finalText) {
    return "";
  }
  finalText = finalText
    .replace(/([.!?])[ \t]*\.[ \t]*/g, "$1 ")
    .replace(/([.!?])[ \t]*:[ \t]*/g, "$1 ")
    .replace(/:[ \t]*:+/g, ":")
    .replace(/[ \t]+$/gm, "");
  // Keep dictated "paragrafo" as paragraph breaks in final text.
  finalText = finalText.replace(/\.\s+par[aá]grafo\b[:.]?/gi, ".\n\n");
  // Final-only rule: in reports, ", sem ..." usually starts a new clause/sentence.
  // Example: "Nao ha alteracao significativa, sem ..." -> "Nao ha alteracao significativa. Sem ..."
  finalText = finalText.replace(/,\s+sem\b/gi, ". Sem");
  // Final-only rules for frequent radiology report turns.
  finalText = finalText.replace(/,\s+n[aã]o\s+h[aá]\b/gi, ". Não há");
  finalText = finalText.replace(/,\s+observa[-\s]*se\b/gi, ". Observa-se");

  if (/[.!?]$/.test(finalText)) {
    return finalText;
  }
  return `${finalText}.`;
}

export function normalizeMedicalDictationPtBr(input: string): string {
  return normalizeMedicalDictationPtBrRealtime(input);
}

export function medicalDictationTextToBrText(input: string): string {
  const normalized = normalizeParagraphMarkersForExport(input);
  if (!normalized) {
    return "";
  }

  return normalized
    .split(/\n{1,}/)
    .map((paragraph) => escapeHtml(paragraph.trim()))
    .filter(Boolean)
    .join("<br><br>");
}

export function medicalDictationTextToQuillHtml(input: string): string {
  const normalized = normalizeParagraphMarkersForExport(input);
  if (!normalized) {
    return "<p><br></p>";
  }

  const paragraphs = normalized.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length === 0) {
    return "<p><br></p>";
  }

  return paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
