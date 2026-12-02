---
domain: frontend
module: web
feature: video-panel
summary: Video editor screen at /video: island, endpoints, prototype and end-to-end run (EP-27.11).
paths: [docs/features/video-importacao/**, docs/features/video-marcacao/**, ui/web/src/islands/video/*, ui/web/src/features/video/*.ts, ui/public/video.html, scripts/e2e-video.js, tests/video-panel-model.test.js, tests/video-clips-model.test.js, tests/video-batch-model.test.js, tests/video-suggest-model.test.js, docs/features/video-editor-card/**, docs/features/video-painel/**, docs/features/video-sugestao/**]
keywords: [sugestao, suggest, reacoes, motores, clips, recortes, marcacao, timeline, video, panel, painel, prototype, editor, recording script, EP-27]
updated: 2026-11-30
---
# Video panel

| File | Responsibility |
|---|---|
| `docs/features/video-painel/03-prototype.html` | Clickable prototype of the screen with demo data, waiting for approval. |
| `docs/features/video-painel/_status.md` | Dossier of EP-27.11. |
| `docs/features/video-painel/evidence/` | Screenshots of the prototype at 1280 and 390 px. |
| `ui/public/video.html` | Page shell with the shared side menu and the island root. |
| `ui/web/src/features/video/model.ts` | Pure rules: stages, approval rule, ids, labels. |
| `ui/web/src/features/video/api.ts` | Typed client, upload with progress. |
| `ui/web/src/islands/video/*.tsx`, `useVideo.ts`, `video.css` | Screen: header, steps, upload, transcribe, edit (cuts, style, words), review and approval. |
| `tests/video-panel-model.test.js` | Model and client unit tests. |
| `scripts/e2e-video.js` | Browser run of CP-09 to CP-13 (`npm run e2e:video`). |
| `ui/web/src/islands/video/CutsList.tsx` | List of removed stretches: play the join in the final video or the stretch in the recording. |
| `ui/web/src/islands/video/InterruptedNotice.tsx` | Amber "Interrompido" notice of a job stopped by a restart (EP-28.09): kept windows, Tentar de novo and Descartar. |
| `ui/web/src/features/video/import-model.ts` | Pure rules of "Importar do disco" (EP-28.08): GB progress text, short sha256, name and size sources, API error code to message. |
| `ui/web/src/islands/video/ImportCard.tsx` | Card "Importar do disco" in the upload step: path and name fields, progress in GB, cancel, errors (EP-28.08). |
| `ui/web/src/islands/video/ImportNotice.tsx` | Error box of the import card: allowed folders, `.env` example for `HARNESS_VIDEO_IMPORT_ROOTS`. |
| `ui/web/src/islands/video/ImportResult.tsx` | Result card in the transcribe step: link or copy done, "Calculando a verificação (sha256)", then "Verificado". |
| `docs/features/video-marcacao/` | Dossier and prototype of EP-28.04: manual marking of clips on a long recording. |
| `ui/web/src/features/video/clips-model.ts` | Pure rules of manual marking (EP-28.04): `snapToWords`, `clipFromWords`, `clipWarnings`, `zoomWindow`, `nudge`, `snapEdge`, `acceptSuggested`, `discardClip`, new clip and id. |
| `ui/web/src/features/video/clips-view.ts` | Pure data for the screen: timeline bars from the overview, word range by time, transcript paragraphs with silence notes. |
| `tests/video-clips-model.test.js` | Unit tests of the marking rules (CP-01 to CP-05, CP-09, CP-10) and of the clips client. |
| `ui/web/src/islands/video/StepSwitch.tsx` | Switch between "Recortes" and "Cortes e legenda" of a transcribed video. |
| `ui/web/src/islands/video/ClipsStep.tsx` | The "Recortes" step: composes player, timeline, transcript, list and footer; live message and narrow tabs. |
| `ui/web/src/islands/video/ClipsPlayer.tsx` | Real `<video>` (range requests), preview bar, transport, mark buttons, margin slider, live region. |
| `ui/web/src/islands/video/ClipsTimeline.tsx` | Overview strip, zoom controls and zoom strip with ticks and legend. |
| `ui/web/src/islands/video/TimelineStrip.tsx` | One strip: speech and loudness bars, clips, pending mark, playhead; click or drag to seek. |
| `ui/web/src/islands/video/ClipsTranscript.tsx` | Words around the playhead: click to seek, drag or Shift+click to create a clip, silence notes. |
| `ui/web/src/islands/video/ClipsList.tsx` | Clip list with the empty guide and the card of a mark in progress. |
| `ui/web/src/islands/video/ClipItem.tsx` | One clip: title, destination, warnings, preview, remove; pending suggestions get Aceitar and Descartar. |
| `ui/web/src/islands/video/ClipNudges.tsx` | Start and end adjustment: ±1 s and snap to the nearest word. |
| `ui/web/src/islands/video/ClipsFooter.tsx` | Sticky footer: save state, "Aprovar lista e gerar N recortes" and the summary dialog (its dialog is `BatchDialog`). |
| `ui/web/src/features/video/batch-model.ts` | Pure rules of the batch panel (EP-28.05): estimate (0.35x), friendly error and refusal texts, check summary, headline, per-item actions. |
| `tests/video-batch-model.test.js` | Unit tests of the batch rules. |
| `ui/web/src/islands/video/BatchDialog.tsx` | Summary dialog before generating: list, "fica de fora", estimate, inline server refusal. |
| `ui/web/src/islands/video/BatchCard.tsx` | The batch on screen: live headline, overall progress, cancel, items, "Gerar os cancelados", back to the list. |
| `ui/web/src/islands/video/BatchItem.tsx` | One clip: state, progress, friendly error with "ver detalhes", retry. |
| `ui/web/src/islands/video/BatchItemDone.tsx` | Finished clip: file, check result, play, "Assisti ao vídeo inteiro" and "Aprovar" for that file. |
| `ui/web/src/islands/video/BatchCancel.tsx` | "Cancelar lote" with a confirmation dialog. |
| `ui/web/src/islands/video/useBatch.ts` | Reads and polls `lote.json`; start, retry, cancel and approve one file. |
| `ui/web/src/islands/video/batch.css` | Styles of the batch, narrow layout down to 320 px. |
| `ui/web/src/islands/video/useClips.ts` | Loads clips, words and overview; debounced save with `rev`; `stale_clips` reload. |
| `ui/web/src/islands/video/useClipOps.ts` | Marking and list operations (mark in/out, from words, patch, nudge, snap, preview, accept, discard, remove). |
| `ui/web/src/islands/video/usePlayer.ts` | Player state: time, play, seek, preview limited to one clip. |
| `ui/web/src/islands/video/useZoom.ts` | Zoom level and window that re-centres when the playhead leaves it. |
| `ui/web/src/islands/video/useClipKeys.ts` | Shortcuts I, O, Space, arrows, plus and minus; off while typing or with a dialog open. |
| `ui/web/src/islands/video/clips.css`, `clips-narrow.css` | Styles of the step; narrow layouts down to 320 px by container queries. |
| `ui/web/src/islands/video/clips-list.css` | Styles of the clip list, footer and approval dialog of the "Recortes" step (EP-28.04). |
| `docs/features/video-sugestao/` | Dossier, BDD and prototype of EP-28.03: clip suggestions. |
| `ui/web/src/features/video/suggest-model.ts` | Pure rules of the suggestions (EP-28.03): engine grouping and default, consent, estimate, score label, reaction navigation and thinning, issue texts. |
| `tests/video-suggest-model.test.js` | Unit tests of the suggestion rules and of the reactions, engines and suggest client calls. |
| `ui/web/src/islands/video/useSuggest.ts` | Reactions, engines, the suggest job and its outcome (reloads the list when it ends). |
| `ui/web/src/islands/video/SuggestPanel.tsx` | "Sugerir recortes" block of the list: button, progress with cancel, error box with "Tentar com outro modelo". |
| `ui/web/src/islands/video/SuggestDialog.tsx` | Dialog: engine and model, what is sent, consent (remote only), count, destination, estimate. |
| `ui/web/src/islands/video/EngineChoice.tsx` | Radio group of engines and models: local first, remote second, "em breve" and unavailable disabled. |
| `ui/web/src/islands/video/ReactionControls.tsx` | "Mostrar reações", "Reação anterior", "Próxima reação" and the legend. |
| `ui/web/src/islands/video/SuggestedItem.tsx` | Pending suggestion: title, score "N/10" with caption, reason, hook, Aceitar, Descartar, Pré-visualizar. |
| `ui/web/src/islands/video/SuggestedNote.tsx` | Reason, engine and hook in quotes of a suggested clip (pending or accepted). |
| `ui/web/src/islands/video/suggest.css` | Styles of reaction ticks, the suggestion panel, dialog and items. |
