import ReactDOM from "react-dom/client";
import { SonioxProvider } from "@soniox/react";
import App from "./App";

let apiKeyPromise: Promise<string> | null = null;

async function fetchStaticApiKey(): Promise<string> {
  if (!apiKeyPromise) {
    apiKeyPromise = fetch("/api/soniox-api-key")
      .then(async (response) => {
        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "Falha ao obter chave Soniox.");
        }

        const payload = (await response.json()) as { api_key: string };
        return payload.api_key;
      })
      .catch((error) => {
        apiKeyPromise = null;
        throw error;
      });
  }
  return apiKeyPromise;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <SonioxProvider apiKey={fetchStaticApiKey}>
    <App />
  </SonioxProvider>
);
