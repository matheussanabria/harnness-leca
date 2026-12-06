# Audio spike (EP-30.07)

Samples for the decision in `docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md`.

- `voz-local-maria.mp3`: 25 s, Windows SAPI voice "Microsoft Maria Desktop" (pt-BR), read the same text used in the first video's topic.
- `voz-local-maria-palavras.json`: the transcription events (word start and end in seconds) from the local engine of 27.04, model `small`.
- `fx-click.mp3`, `fx-pop.mp3`, `fx-whoosh.mp3`, `fx-typing.mp3`, `fx-stamp.mp3`: effects made by `tools/video-spike/audio-fx.js` (no third-party file).

To recreate the effects: `node tools/video-spike/audio-fx.js <folder>`.
Listen and say whether the quality is enough. The author could not judge it by ear.
