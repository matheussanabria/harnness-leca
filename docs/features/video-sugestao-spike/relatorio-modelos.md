# EP-28.12 spike report: other models and frames for clip suggestions

Date: 2026-12-01. Scripts: `tools/video-spike/run-modelos.js`, `run-modelos-frames.js`, `build-review-modelos.js`.
Raw outputs stay local in `projects/harness-leca/video/demo-legendas/trabalho/spike-sugestao/modelos/` (not tracked).

**Status: closed on 2026-12-01.** The review approved every window, so it does not tell the models apart (see Result).

## Input and method
The same live as EP-28.10 (GTA 6 gameplay, 1 h 59 min, 6811 words, 128 strong audio reactions), 12 chunks of 10 minutes,
the product prompt, parser and selection rules of EP-28.03 (minimum score 3). Each model keeps up to 3 clips.

## Text arm
Times are the sum of the call times of each model (models ran in parallel). Cost is what each tool reported.

| Model | Chunks answered | Candidates | Highest own score | Time | Reported cost |
|---|---|---|---|---|---|
| Claude Haiku | 12/12 | 11 | 4 | 196 s | US$ 0.04 |
| Claude Sonnet | 12/12 | 24 | 7 | 195 s | US$ 0.57 |
| Claude Opus | 12/12 | 31 | 6 | 190 s | US$ 1.10 |
| gpt-oss-120b (Groq) | 12/12 | 18 | 9 | 583 s | US$ 0.03 |
| DeepSeek V4.1 Flash (OpenCode free) | 12/12 | 21 | 8 | 680 s | none |
| MiMo V2.6 Flash (OpenCode free) | 12/12 | 29 | 8 | 1237 s | none |
| Nemotron 3 Ultra (OpenRouter free) | 12/12 | 31 | 10 | 1361 s | none |

Left out of the review for not covering the whole live:

| Model | Chunks answered | Reason |
|---|---|---|
| Qwen 3.8 27B (Groq) | 4/12 | Input tokens per minute limit (7000) refuses the larger chunks |
| Gemini 3.1 Pro (OpenRouter) | 0/12 | HTTP 402, account without credit |
| GPT-6.1 Sol (OpenRouter) | 0/12 | HTTP 402, account without credit |
| Gemma 4 31B (OpenRouter free) | 0/12 | HTTP 429 and timeouts |

Scores are each model's own and are not comparable between models.

## Frames arm
The 12 windows proposed by more text models (then by score), 6 frames of 480 px each, speech from 60 s before to 30 s
after, judged by Claude Sonnet: 12/12 answered, 218 s, US$ 0.48 reported, own scores from 2 to 6.
Text and low-resolution frames only; audio and the video file never left the machine.

## Result of the blind review (2026-12-01)
The person marked all 8 windows as a good clip, with no notes. Acceptance is therefore the same everywhere:

| Result | Good / reviewed |
|---|---|
| Claude Haiku, Sonnet, Opus | 3/3 each |
| gpt-oss-120b, DeepSeek, MiMo, Nemotron | 3/3 each |
| Frames arm (Claude Sonnet) | 3/3 |

Windows by number of results that proposed them: four windows by 7, 6, 4 and 3 results, the other four by one each.

**What it does and does not say**
- No model and no arm did better than another on this criterion. The frames did not add a measurable gain.
- The earlier verdict in the panel ("the excerpts still do not please") did not repeat here, although part of the windows
  overlap suggestions seen there. Why is not known: the page, the criterion or the moment may differ.
- A yes/no judgement saturated. A next comparison needs a ranking or a 1 to 5 grade, and a live with more speech.

## Recommendation
Keep Claude Haiku as the default of EP-28.03: nothing measured justifies a change, and it was the cheapest Claude result.
The free models tie on this criterion but took about 3 to 7 times longer, and their providers may keep the text.

## Observations before the review
- 24 clips from 8 results merged into 8 windows (clips overlapping in half or more): the models converge strongly.
- Hypothesis, not tested: the limit may be the input (sparse speech, `base` transcription) more than the model.

## Limits
- One live of one kind and one reviewer. Part of the windows overlap suggestions the person already saw in the panel, so
  the review is not fully blind for those.
- Long pauses in the free runs (about one hour between 12:08 and 13:05 UTC) make their times unreliable.

## Problems found
- `tools/lib/llm.js` removes the OpenCode temporary folder in a `finally` block; on Windows the removal can fail with
  `EPERM` and the answer already received is lost. Not fixed here; the affected chunks were asked again.

## How to rerun the score
`node tools/video-spike/build-review-modelos.js --score <avaliacao-spike-modelos.json>`; the answers of 2026-12-01 are
kept locally as `trabalho/spike-sugestao/modelos/avaliacao.json`.

## Round 2026-12-02 (live os-socios-genios, speech-heavy, grades 1 to 5)
Six merged windows graded blind by one reviewer (4, 4, 5, 5, 4, 3; mean 4.17). Per model, after opening chave.json
(a window counts for every model that suggested it; 3 windows per model):

| Model | Windows | Grades | Mean |
|---|---|---|---|
| opencode/mimo-v2.6-flash-free | 3 | 4, 5, 5 | 4.67 |
| opencode/deepseek-v4.1-flash-free | 3 | 4, 5, 3 | 4.00 |
| claude:haiku (default of EP-28.03) | 3 | 4, 4, 3 | 3.67 |
| openrouter/nvidia-nemotron-3-ultra | 0 | no window | n/a |

Reading: the sample is too small to change the default; the free models are not worse here, but they were slower and
their providers may keep the text. The reviewer's notes became EP-35.
