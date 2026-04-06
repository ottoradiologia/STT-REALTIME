# STT-REAL — Laboratório Soniox React

## O que é este projeto

Projeto **laboratório** para desenvolvimento e teste de reconhecimento de voz (STT) em tempo real para **radiologia médica** em pt-BR. O objetivo final é **exportar o componente de reconhecimento de voz tratado** para uso em outro projeto de produção.

Não é uma aplicação final — é uma bancada de testes.

## Arquitetura

```
soniox-react-lab/
├── src/components/soniox/   ← Componentes exportáveis (o produto deste lab)
│   ├── SonioxRealtimeRadiology.tsx   # Componente principal com UI (modos full/medical)
│   ├── useRadiologyRecording.ts      # Hook que encapsula @soniox/react
│   ├── radiologyContext.ts           # Vocabulário de radiologia (600+ termos)
│   ├── punctuation.ts                # Pipeline de normalização de ditado médico
│   └── index.ts                      # Barrel exports
├── server/index.ts          ← Backend Express (entrega API key do Soniox)
└── App.tsx                  ← UI de teste (editor Quill + controles STT)
```

**Frontend:** React + TypeScript + Vite (porta 5173)
**Backend:** Express (porta 8787) — proxy de API key
**Proxy:** Vite redireciona `/api/*` para o backend

## Comandos

```bash
npm run dev          # Sobe frontend + backend simultaneamente
npm run dev:web      # Só frontend (Vite)
npm run dev:server   # Só backend (tsx watch)
npm run build        # Build de produção
```

## Componentes exportáveis (núcleo do projeto)

Os arquivos em `src/components/soniox/` são o produto deste laboratório. Tudo ali é projetado para ser copiado/importado em outro projeto React.

### Hook: `useRadiologyRecording`
- Modelo: `stt-rt-v4` com `language_hints: ["pt"]`
- Endpoint detection com `max_endpoint_delay_ms: 1200`
- Retorna `RadiologyTranscriptSnapshot` com variantes do texto (raw, medical, com HTML)

### Pipeline de normalização: `punctuation.ts`
- Converte comandos falados em pontuação ("ponto", "vírgula", "parágrafo", etc.)
- Remove auto-pontuação indesejada do Soniox (pontos de endpoint)
- Normaliza medidas decimais (1 5 mm → 1,5 mm)
- Aplica convenções médicas de capitalização e separação de frases
- Duas funções: `normalizeMedicalDictationPtBrRealtime()` (durante gravação) e `finalizeMedicalDictationPtBr()` (ao parar)

### Contexto de domínio: `radiologyContext.ts`
- 600+ termos médicos/radiológicos para melhorar precisão do STT
- Modalidades de imagem, níveis vertebrais, patologias, anatomia

## Regras de desenvolvimento

- **Idioma do código:** Variáveis e funções em inglês, strings de UI e contexto médico em pt-BR
- **Não adicionar dependências** sem necessidade clara — o objetivo é manter o componente leve para exportação
- **punctuation.ts é o arquivo mais crítico** — mudanças nele afetam toda a normalização de ditado. Testar com frases reais antes de alterar regras
- **API key do Soniox** fica no `.env` (nunca commitar). Em produção, usar o endpoint `/api/temporary-key` para chaves temporárias
- **Não criar testes unitários aqui** — validação é feita manualmente ditando no microfone. Este é um lab, não uma lib publicada
- Ao alterar o hook ou componente, manter compatibilidade com os tipos exportados em `index.ts`

## Variáveis de ambiente

```
SONIOX_API_KEY=...     # Chave da API Soniox
SONIOX_API_BASE=https://api.soniox.com
PORT=8787              # Porta do backend Express
```
