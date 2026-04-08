import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 8787);

function resolveEnvFilePath(): string {
  const explicit = process.env.SONIOX_ENV_FILE?.trim();
  if (explicit) {
    return explicit;
  }
  if (process.env.ELECTRON === "true" && process.execPath) {
    const nextToExe = path.join(path.dirname(process.execPath), ".env");
    if (fs.existsSync(nextToExe)) {
      return nextToExe;
    }
  }
  return path.resolve(process.cwd(), ".env");
}

function getSonioxRuntimeConfig() {
  let fileVars: Record<string, string> = {};
  try {
    const envPath = resolveEnvFilePath();
    if (fs.existsSync(envPath)) {
      fileVars = dotenv.parse(fs.readFileSync(envPath));
    }
  } catch {
    // Ignore .env parsing errors and fallback to process env.
  }

  const sonioxApiKey = (fileVars.SONIOX_API_KEY ?? process.env.SONIOX_API_KEY ?? "").trim();
  const sonioxApiBase = (fileVars.SONIOX_API_BASE ?? process.env.SONIOX_API_BASE ?? "https://api.soniox.com").trim();
  return { sonioxApiKey, sonioxApiBase };
}

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/soniox-api-key", (_req, res) => {
  const { sonioxApiKey } = getSonioxRuntimeConfig();
  if (!sonioxApiKey) {
    res.status(500).json({ error: "SONIOX_API_KEY nao configurada no backend." });
    return;
  }

  // Endpoint deliberadamente simples para ambiente local de teste.
  res.json({ api_key: sonioxApiKey });
});

app.post("/api/temporary-key", async (req, res) => {
  const { sonioxApiKey, sonioxApiBase } = getSonioxRuntimeConfig();
  if (!sonioxApiKey) {
    res.status(500).json({ error: "SONIOX_API_KEY nao configurada no backend." });
    return;
  }

  const body = req.body as { expiresInSeconds?: number };
  const requested = body?.expiresInSeconds;
  const expiresInSeconds =
    typeof requested === "number" && requested >= 30 && requested <= 3600 ? requested : 90;

  try {
    const response = await fetch(`${sonioxApiBase}/v1/auth/temporary-api-key`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sonioxApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        usage_type: "transcribe_websocket",
        expires_in_seconds: expiresInSeconds
      })
    });

    const payload = (await response.json()) as { api_key?: string; expires_at?: string; error_message?: string };
    if (!response.ok || !payload.api_key) {
      res.status(response.status || 502).json({
        error: payload.error_message ?? "Nao foi possivel criar chave temporaria Soniox."
      });
      return;
    }

    res.json({ api_key: payload.api_key, expires_at: payload.expires_at });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    res.status(502).json({ error: `Falha na comunicacao com Soniox: ${message}` });
  }
});

const distDir = process.env.SONIOX_DIST_DIR?.trim() || path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api")) {
      next();
      return;
    }
    if (req.method !== "GET") {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`Soniox local server running on http://localhost:${port}`);
});
