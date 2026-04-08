# Soniox React Lab (PT-BR Radiologia)

Base pronta para testar reconhecimento de fala em tempo real com Soniox e facilitar a migracao para outro projeto como componente reutilizavel.

Guia completo de exportacao: `EXPORT-REACT-GUIDE.md`.

## Stack

- React + Vite + TypeScript
- `@soniox/react` + `@soniox/client`
- Backend local em Express para fornecer chave Soniox no laboratorio

## Arquitetura

1. Frontend pede `GET /api/soniox-api-key`.
2. Backend le `SONIOX_API_KEY` no `.env` e retorna a chave para o cliente de teste local.
3. Frontend conecta ao Soniox WebSocket usando essa chave.

## Setup

1. Copie `.env.example` para `.env`.
2. Preencha `SONIOX_API_KEY` com sua chave real.
3. Instale dependencias:

```bash
npm install
```

4. Rode frontend + backend:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8787`

## Teste rapido

1. Abra o app no navegador.
2. Permita acesso ao microfone.
3. Clique em **Iniciar**.
4. Dite termos de radiologia em portugues.
5. Use **Finalizar trecho** para forcar fechamento de frase.
6. Clique em **Parar** para encerrar a sessao.
7. Selecione o modo de exibicao:
   - **Bruto**: texto original do Soniox.
   - **Ditado Medico**: normalizacao para ditado radiologico (pontuacao falada e merge de cortes indevidos).
8. Use o **Editor de laudo (Quill)** para revisar e editar o texto final no modo escolhido.

## Preset radiologia (PT-BR)

A configuracao aplicada no hook reutilizavel:

- `model: "stt-rt-v4"`
- `language_hints: ["pt"]`
- `language_hints_strict: true`
- `enable_endpoint_detection: true`
- `context.general` com dominio de saude/radiologia
- `context.terms` com glossario inicial de radiologia

## Pontuacao e ditado radiologico

- O app oferece dois modos: `Bruto` e `Ditado Medico`.
- Em `Ditado Medico`, a regra e **pontuacao somente falada** (sem inserir virgulas automaticas extras).
- Comandos falados como `ponto`, `virgula`, `dois pontos` e `paragrafo` sao convertidos para sinais.
- Durante `recording`, pausas curtas no meio da frase sao unidas (sem criar ponto automatico indevido).
- O ponto final automatico e aplicado somente ao encerrar (`stop`) se o texto terminar sem pontuacao.
- O normalizador tambem junta cortes indevidos de endpoint (ex.: `de. Provavel` -> `de provavel`).
- `ponto paragrafo` gera **novo paragrafo real** no editor Quill.
- Limpeza conservadora remove artefatos obvios (`. .`, `, .`) e normaliza decimal (`0, 4` -> `0,4`).
- Implementacao: `src/components/soniox/punctuation.ts`

Arquivos:

- `src/components/soniox/radiologyContext.ts`
- `src/components/soniox/useRadiologyRecording.ts`
- `src/components/soniox/SonioxRealtimeRadiology.tsx`

## Migrar para outro projeto

Copie os arquivos abaixo:

- `src/components/soniox/SonioxRealtimeRadiology.tsx`
- `src/components/soniox/useRadiologyRecording.ts`
- `src/components/soniox/radiologyContext.ts`
- `src/components/soniox/index.ts`

No novo projeto:

1. Instale `@soniox/react` e `@soniox/client`.
2. Garanta que a aplicacao esteja envolvida por `SonioxProvider`.
3. Mantenha um endpoint backend para chave Soniox (`/api/soniox-api-key`) no laboratorio local.
4. Importe o componente:

```tsx
import { SonioxRealtimeRadiology } from "./components/soniox";
```

## Observacoes de seguranca

- Neste laboratorio local, a chave e entregue por `GET /api/soniox-api-key` para simplificar os testes.
- Em producao, prefira temporary key curta (60-120s) e nao entregue chave de projeto ao frontend.
- Mantenha logs sem audio bruto ou transcricao sensivel quando em producao.
