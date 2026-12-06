# ADR-024: Audio for generated video: local voice aligned by transcription, synthesized effects, no music yet

- Status: accepted (EP-30, story 30.07, 2026-12-03); the person listened to the samples and accepted the local voice for the MVP
- Date: 2026-12-03
- Related: ADR-023 (video-scenes@1, `sfx` cues stored not played), ADR-021 (recorded video editing, local transcription), ADR-018 (motion export without audio), EP-30 stories 30.08 and 30.09

## Context
The reference reels depend on a sound effect per animation and on a voice synced word by word. Today the motion export is silent and `sfx[]` cues are stored but never played. Three things have to be decided: where the voice comes from, where the effects come from, and whether music enters. Rules: nothing leaves the machine without explicit consent, no third-party file of uncertain licence enters the repository, and a real person's voice only with their authorisation.

## What was measured (this machine, Windows 11, 2026-12-03)
Text of 49 words in Brazilian Portuguese (25.5 s of speech). Samples to listen to are in `docs/features/video-do-zero/audio-spike/`; the scripts are `tools/video-spike/audio-fx.js` and the transcription path of story 27.04.

| Option | Result | Cost | Word timing |
|---|---|---|---|
| (a) The person records | Not recorded in this spike (needs the person); the path is the same as (b) after the audio exists | free | yes, by transcription (27.04) |
| (b) Local synthetic voice, Windows SAPI "Microsoft Maria Desktop" (pt-BR) | 25.5 s of audio made in 1.8 s (0.07x of the speech length) | free, offline | by transcription: faster-whisper `small`, 14.5 s for the 25.5 s (0.57x); 43 of 49 words right (error rate 0.12); last word ends at 24.5 s |
| (b2) Same voice, word events of the synthesizer | Incomplete (stopped after 6 words) and out of step with the audio (word "como" 0.6 s later than in the transcription) | free | rejected |
| (c) Paid or remote voice service | **Not tested.** It needs a person's consent and a key in the existing secret store, and none exists; no price was assumed | unknown | unknown |

Naturalness was **not judged**: the author cannot listen. The error rate above is only a proxy for how intelligible the voice is. SAPI voices are system voices and tend to sound mechanical; this must be decided by ear.

Effects: five effects (click, pop, whoosh, typing, stamp) made by synthesis in 40 lines of Node, no random numbers, so the same call writes the same file (checked byte by byte); every file peaks at -1 dB, 0.06 to 0.5 s long, 1 to 5 KB as MP3.

## Decision
1. **Voice, first version: a local synthetic voice, aligned by transcription.** The script text is spoken, the audio is transcribed with the local engine of 27.04, and the recognised words are matched **by order** to the words of the script (the script is known, so recognition errors do not matter much). The result is a start and end time per script word, which story 30.08 uses to time captions. Cost in money is zero; cost in time is about 4 s of synthesis and 35 s of transcription per minute of speech on this machine.
2. **A recorded voice (a) is the same path and is offered as the better-sounding alternative.** The person records, the same alignment runs. Nothing else changes in 30.08.
3. **A voice service (c) is not part of this decision.** It enters only through a later story, after the person consents, with the key in the existing secret store and a measured price per minute. Until then the product states that the voice is local.
4. **Effects: synthesized, in the repository, no licence to carry.** The generator becomes a service in 30.09. No effects pack is adopted, so no third-party licence text is needed. A pack may be added later only with a licence that allows commercial use and redistribution in the app, and the licence passage is then copied here.
5. **Music: not in this version.** Two of the four fully generated references have none. If it is added later, only a track with a clear licence.
6. **The `sfx` cues of ADR-023 keep their meaning**; their names map to the five effects (`click`, `pop`, `whoosh`, `typing`, `stamp`).

## Alternatives considered
- Word events of the synthesizer for timing: rejected, incomplete and out of step (measured above).
- Transcribing without the script: rejected, it adds errors we can avoid because the text is known.
- Third-party effects pack: rejected for now, because it brings a licence, a download and a file of terceiros into the repository for sounds that are simple to synthesize.
- A voice service first: rejected, it needs consent and a secret, and the price is unknown.

## Consequences
- **Story 30.08** aligns recognised words to script words by order and feeds the caption timing. It must handle a transcription with a different word count (insertions and deletions), as seen here (50 recognised against 49 spoken).
- **Story 30.09** needs an audio track in the export. ADR-018 chose export without ffmpeg; ffmpeg exists here for 27.04 but is not guaranteed on another machine, so the first choice is to encode the audio with the same WebCodecs and mediabunny path, and ffmpeg only if that fails.
- **Platform:** SAPI exists only on Windows. macOS (`say`) and Linux (`espeak-ng`) need their own adapter, and the voice quality will differ per system. The voice step must sit behind a small interface (`speak(text, voice) -> wav`) so the engine can change.
- The pt-BR voice is a system component, not ours: it must not be redistributed, and the app asks the system for it.
- The synthetic voice is stated as such in the product; an audio made from a real person's voice needs that person's authorisation recorded.

## Open
- The person listens to `voz-local-maria.mp3` and the five `fx-*.mp3` and says whether the quality is enough to go on, or asks for a recorded voice or a service (which opens a new story).

## Amendment 2026-12-03: blind listening and engine choice (EP-30.19)
- **Evaluator:** one person, the repository owner. The story asked for 3 to 5; the person accepted one for now.
- **Blind test:** samples C, E, G (first round), then F and I, were discarded. Order of the rest: 1 `piper:faber-medium`, 2 `piper:jeff-medium`, 3 `kokoro:pm_alex`, 4 `kokoro:pm_santa`. Pronunciation of "Rárnes" accepted.
- **Scores:** the person answered "3 to 4 for all", with no separate score per engine. C and G (SAPI) had been discarded.
- **Choice:** `faber-medium` for the MVP. It is the default voice, with SAPI as fallback when the engine, the model or ffmpeg is missing.
- **Use (D6):** the repository will be open source; content made with it, such as Instagram reels, has commercial use. So a voice must allow commercial use of its audio. `faber-medium`: own dataset CC0, fine-tuned from a base listed as CC BY 4.0; Piper and espeak-ng are GPL-3.0 and run from a separate venv, not distributed with the repository. Not legal advice.
- **Open:** word alignment error p50/p95 (CP-04). `doctor` lists Piper and Kokoro as optional (CP-02).
- **Credit (decided 2026-12-03):** the repository credits the base voice (Hi-Fi TTS reader 92, CC BY 4.0) in the root README.
