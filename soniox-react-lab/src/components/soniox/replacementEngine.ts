/**
 * Motor de substituições médicas compiladas a partir de replaces.json.
 * Regex patterns são compilados uma única vez no module load time.
 */
import rawReplacements from "./replaces.json";

type RawEntry = { from: string; to: string };
type CompiledReplacement = { pattern: RegExp; to: string };

const HAS_ACCENTED = /[À-ÿ]/;
const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;

function buildPattern(from: string, flags: string): RegExp {
  const escaped = from.replace(REGEX_SPECIAL, "\\$&");
  if (HAS_ACCENTED.test(from)) {
    // JS \b doesn't treat accented chars as word chars — use custom boundaries
    return new RegExp(
      `(?<![a-zA-ZÀ-ÿ0-9])${escaped}(?![a-zA-ZÀ-ÿ0-9])`,
      flags,
    );
  }
  return new RegExp(`\\b${escaped}\\b`, flags);
}

function compile(entry: RawEntry): CompiledReplacement {
  const startsUpper = /^[A-ZÀ-Ý]/.test(entry.from);
  const flags = startsUpper ? "g" : "gi";
  return { pattern: buildPattern(entry.from, flags), to: entry.to };
}

// Sort longest-first to prevent shorter matches from consuming parts of longer phrases
const sorted = (rawReplacements as RawEntry[]).slice().sort(
  (a, b) => b.from.length - a.from.length,
);

const compiled: CompiledReplacement[] = sorted.map(compile);

export function applyJsonReplacements(input: string): string {
  let text = input;
  for (const { pattern, to } of compiled) {
    text = text.replace(pattern, to);
  }
  return text;
}
