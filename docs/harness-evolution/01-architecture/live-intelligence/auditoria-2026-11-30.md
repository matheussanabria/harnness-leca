# Auditoria Fase 0: Live Intelligence & Clipping (2026-11-30)

Somente leitura, baseada no repositório em `4b416e5`. Testes executados: `node --test tests/video-*.test.js`, com 120 casos em 16 arquivos, todos passando. Estratégia: [README.md](README.md).

## 1. Inventário

| Funcionalidade | Classificação | Evidência |
|---|---|---|
| Diagnóstico de dependências e pastas | Implementada e testada | `tools/video-doctor.js`, `tools/lib/video/paths.js` |
| Sonda de mídia | Implementada e testada | `ui/server/services/video-probe.service.js` |
| Transcrição local em janelas de 10 min, retomável | Implementada e testada | `tools/lib/video/transcribe_worker.py`, `video-transcribe-resume.service.js` |
| Índice de frases e pausas (`video-index@1`) | Implementada e testada | `ui/server/services/video-index.service.js` |
| Cortes por pausa | Implementada; só fala sintética | `video-cuts-plan.service.js` |
| Legendas (3 estilos, PNG por estado) | Implementada e testada; alguns casos só no Windows | `video-captions-layout.service.js` |
| Composição, renderização e fila | Implementada e testada; fila em memória | `video-render.service.js`, `video-queue.service.js` |
| Conferência automática | Implementada; só vídeos sintéticos | `video-check.service.js` |
| Aprovação por hash | Implementada; o aprovador é o usuário do sistema operacional, sem identidade (ADR-013) | `video-panel.controller.js`, `video-approval.service.js` |
| Ferramentas de agente e skill | Parcial: só CLI, sem fiação no chat do app | `video-tools.service.js`, `.claude/skills/video-editor/` |
| Painel `/video` | Implementado; E2E com fala sintética | `ui/web/src/islands/video/`, `scripts/e2e-video.js` |
| Destinos | Implementado; limites nunca conferidos (`checkedAt: null`) | `ui/server/services/video-targets.js` |
| Perfil de estilo (27.10) | Não implementada | — |
| EP-28.03 a 28.06 | Planejadas | `02-epics/EP-28-recortes-de-videos-longos/` |
| Importação por URL | Não implementada (o `yt-dlp` só é detectado) | `tools/lib/video/doctor.js` |
| Origem e autorização de uso | Não implementada | — |
| Segmentação por assunto, resumos, busca | Não implementada | — |
| MCP de vídeo | Não implementado | — |
| Concat | Só citado numa conversa de 2026-11-28; sem spike nem ADR | `projects/harness-leca/chats/` |

## 2. Peças reaproveitáveis para a inteligência
- Camada de motores de IA: `tools/lib/engines/` (claude, gemini, codex, opencode).
- Runtime local com Ollama: `tools/lib/runtime/`.
- SQLite do EP-17: `ui/server/db/`, candidato para persistir jobs e sessões.

## 3. Inconsistências encontradas e corrigidas em 2026-11-30
- O índice mostrava EP-27 e EP-28 como "Planejado" (0/12 e 0/6). Agora mostra "implementadas, aguardando aceite".
- O ADR-021 estava "proposed" com limite padrão de 180 s, enquanto o código usa 1800 s. Agora está aceito, com 30 min no ADR e no mapa.
- Nos dossiês, a etapa commit-pr estava aberta em 12 casos com o código já no main. Agora está marcada como feita, com o commit.
- O dossiê do painel dizia que não havia item no menu lateral; o commit `fc10216` já tinha incluído.

## 4. Pendências que continuam abertas
- Revisão de código aberta em 7 dossiês: doctor, contrato, sonda, transcrição, legendas, destinos e fonte longa.
- 27.09: falta a fiação no chat do app e o teste CP-07 com chat real.
- 27.10 não iniciada.
- Nenhuma história do EP-27 ou do EP-28 foi aceita formalmente.
- Live real de 1 h nunca medida; a faixa do YouTube horizontal (300 a 900 s) é uma suposição.

## 5. Riscos
- Qualidade da sugestão sem linha de base com fala real.
- Jobs perdidos ao reiniciar o servidor.
- Aprovação sem identidade comprovada.
- Envio de texto a motor externo sem consentimento.
- Licença AGPL de editores externos.
