# Local voices spike (EP-30.19)

Status: measurements and licences done; the blind listening ranking by the user is pending (decision D8). At the time of the spike the default voice was SAPI (Maria); since the follow-up of 2026-12-03 the default is Piper `faber-medium`, with SAPI as fallback. No voice service outside this machine was used.

## Method

- One script (5 sentences, 48 words after normalisation) read by 9 voices. Samples were shuffled and labelled with letters; the mapping lives outside the repository and is not published here.
- **Intelligibility (WER):** each sample transcribed locally with faster-whisper 1.2.1, `language=pt`, `beam_size=5`, int8 on CPU, models `small` (primary) and `base` (check). Run from an empty directory (a folder called `base` in the current directory shadowed the model name in the first attempt). Word error rate by edit distance over words.
- **Normalisation (reference and transcript alike):** lowercase, accents removed, punctuation removed, `20` read as `vinte` and `2` as `dois`, and the brand word mapped to one token. "Rárnes" is the intended pronunciation hint for Harness, so the variants `rarnes`, `harness`, `harnes`, `rarnez`, `rarness` are all that token and never counted as errors. Other mishearings of it (for example `rarnis`, `rarnas`, `hannes`) do count.
- **Speed (RTF = synthesis time / audio time, lower is faster):** the same script, synthesised again into a scratch folder (samples untouched). Three runs per voice, median reported.
  - "In process": model loaded once (load time measured apart), then 3 synthesis runs. Piper and Kokoro through their Python APIs.
  - "End to end": `createVoice(...).speak()` as the product calls it, 3 runs, each one a new process (Python start, model load, synthesis, ffmpeg conversion to 16 kHz mono). SAPI is only measured this way (PowerShell start included).
- **CPU load:** another agent was running tests and renders during the measurement. System CPU read 57, 85, 99, 59, 82, 100 % in six samples taken during the in-process run, so every RTF is pessimistic and noisy. Rerun on an idle machine before using any value as a budget.

## Results

WER on one script and one transcription per model: one wrong word is 2.1 points, so differences of one or two words are noise.

| Voice | WER small | WER base | RTF in process (median) | RTF end to end (median) | Model load, s |
|---|---|---|---|---|---|
| SAPI Maria | 0.083 | 0.063 | n/a | 0.032 | n/a |
| SAPI Maria + SSML pauses | 0.042 | 0.063 | n/a | 0.031 | n/a |
| Piper faber-medium | 0.021 | 0.063 | 0.077 | 0.323 | 1.42 |
| Piper cadu-medium | 0.042 | 0.208 | 0.089 | 0.248 | 1.53 |
| Piper jeff-medium | 0.083 | 0.292 | 0.077 | 0.194 | 1.54 |
| Piper edresson-low | 0.104 | 0.333 | 0.061 | 0.223 | 1.89 |
| Kokoro pf_dora | 0.042 | 0.083 | 0.708 | 1.757 | 1.71 (shared) |
| Kokoro pm_alex | 0.000 | 0.083 | 0.607 | 1.061 | 1.71 (shared) |
| Kokoro pm_santa | 0.000 | 0.208 | 0.570 | 0.872 | 1.71 (shared) |

Reading:
- Piper is about 10 times faster than real time in process; Kokoro (int8, CPU) is 0.6 to 0.7, and above 1.0 end to end under load. Results are cached by voice id and text, so the cost is paid once per sentence.
- The end-to-end gap over in process is mostly Python start-up plus model load plus conversion, paid on every call (the runner does not stay resident). A resident worker would remove it; not built.
- WER shows intelligibility to a machine, not naturalness. Ranking by ear is the open decision.
- Piper prints `Missing phoneme from id map: ̃` (nasal tilde) on stderr; audio is still produced.

## Licences

Sources read: the `MODEL_CARD` files next to each Piper voice, and the pages below (read on 2026-12-03). Not legal advice.

| Item | Code | Weights | Training data | Source |
|---|---|---|---|---|
| Piper engine (`piper-tts` 1.8.0) | GPL-3.0-or-later | n/a | n/a | https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md and package metadata |
| Piper voices, in general | n/a | The Piper project grants no licence over voice models and takes no position on whether a model derives from its data | The card's `License` line covers that voice's own dataset only, not the voices it was fine-tuned from | same page |
| faber-medium | n/a | not stated on the card | CC0 (own); fine-tuned from the Hi-Fi TTS reader 92 base (CC BY 4.0 per Piper's list); on Piper's commercial-use list | https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md |
| cadu-medium, jeff-medium | n/a | not stated on the card | CC0; fine-tuned from the CC0 rdh base; on Piper's commercial-use list | same page |
| edresson-low | n/a | not stated on the card | Own dataset CC BY 4.0 (TTS-Portuguese-Corpus), **but fine-tuned from the `ryan` voice, a non-commercial dataset; not on Piper's commercial-use list** | card, same page |
| Kokoro (`kokoro-onnx` 0.6.1) | MIT | Apache 2.0 (kokoro-v1.0 weights) | "permissive/non-copyrighted audio" plus CC BY sets listed on the model card; data of the three pt-BR voices (pf_dora, pm_alex, pm_santa): **not verified** | https://github.com/thewh1teagle/kokoro-onnx (README), https://huggingface.co/hexgrad/Kokoro-82M |
| espeak-ng (phonemiser used by both engines) | GPL-3.0 | n/a | n/a | https://github.com/espeak-ng/espeak-ng (COPYING) |
| `phonemizer` (kokoro-onnx dependency) | GPL-3 (package metadata) | n/a | n/a | package metadata |
| Microsoft Maria (SAPI) | Windows component | Microsoft licence | n/a | not verified; already the default and not redistributed |

Flags:
- **edresson-low: non-commercial lineage.** Exclude it if the repository is used commercially.
- **GPL components (Piper, espeak-ng, phonemizer):** they run as a separate process in an isolated venv and are not distributed with the repository. Whether that is enough for a commercial product is a legal question not answered here.
- Kokoro pt-BR voice data: not verified. The Apache 2.0 weight licence is stated by the model author.
- The Kokoro model files are the `kokoro-onnx` repackaging; their download page was not re-read.

**Decision D6 (open, not taken here):** if the repository is commercial, edresson-low goes out, the GPL components need legal review before any redistribution, and Kokoro's pt-BR data needs checking. If it is not commercial, all voices above are usable. Piper's own advice is to involve a lawyer for commercial use.

## Install (optional, per machine)

Nothing is installed by the repository. The adapter looks for:
- Python venv: `HARNESS_VOICE_PY` or `%LOCALAPPDATA%\harness-tools\voice-venv\Scripts\python.exe` (`~/.harness-tools/voice-venv/bin/python` elsewhere).
- Models: `HARNESS_VOICE_DIR` or `%LOCALAPPDATA%\harness-tools\voices`, with `piper\pt_BR-<voice>.onnx` (+ `.onnx.json`, `MODEL_CARD`) and `kokoro\kokoro-v1.0.int8.onnx` + `kokoro\voices-v1.0.bin`.
- ffmpeg (already required by the video module) to convert to 16 kHz mono.

Steps: create a Python 3.12 venv in that folder; `pip install piper-tts==1.8.0 kokoro-onnx==0.6.1 soundfile==0.14.0` (versions tested here; onnxruntime 1.32.0 and numpy 2.5.5 came as dependencies); download the voice files from their official catalogues and keep each MODEL_CARD beside its model.

Use: `createVoice({ engine: "piper", voice: "faber-medium" })` or `{ engine: "kokoro", voice: "pf_dora" }`. The voice id (`piper:faber-medium`) is part of the cache key. If the venv, a model or ffmpeg is missing, `createVoice` returns the SAPI voice with `fellBackFrom` and `fallbackReason` set; `fallback: false` makes it fail with `voice_unavailable` instead. A failure while running is `voice_failed`; it does not switch voice silently, because cached audio would then carry the wrong id.

## Limitations

- One script, one speaker per voice, single decode: no confidence intervals.
- No resident worker: model load repeats on every call.
- `doctor` detection (story CP-02) and the alignment ground truth (RF3, RF4, CP-03, CP-04) are not part of this spike.
- Text is limited to 600 characters, like SAPI, and travels in an environment variable, never in the argument list.

## Open decision

The user ranks the blind samples. Until then: default stays SAPI, no ADR-024 amendment, D5 (Python engines in an isolated venv) not confirmed.
