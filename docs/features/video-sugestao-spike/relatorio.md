# EP-28.10 spike report: how to suggest clips from a long live

Date: 2026-11-30. Scripts: `tools/video-spike/` (`README-sugestao.md` says how to rerun). Raw outputs stay local in `projects/harness-leca/video/demo-legendas/trabalho/spike-sugestao/` (not tracked).

## Input
One real live: GTA 6 gameplay, 1 h 59 min, 480p, Portuguese. Transcription with faster-whisper `base` and the voice filter: 6811 words, 859 sentences, about 57 words per minute. Little speech; much of what happens is on screen.

## Round 1: four modes, "best moments" prompt (N = 5 clips each, 30 to 90 s)
| Mode | Wall time | Per hour of live | Memory | Cost |
|---|---|---|---|---|
| A. Text rules | 21 ms | instant | 51 MB | none |
| A+. Text rules and loudness | 0.4 s | instant | 58 MB | none |
| B. Ollama `qwen3.5:4b`, CPU only (Ryzen 5 7430U, 15 GB) | 744 s | 6.2 min | about 3.4 GB (model size reported by Ollama; process sampling did not count the weights) | none |
| C. Claude Haiku through the CLI, text only | 129 s | 65 s | runs remotely | US$ 0.017 reported by the CLI (input 24, output 7812, cache 43,562 created and 35,376 read) |

Observations: the text rules found almost nothing (10 exclamations, no laughter words) and picked the talkative first 12 minutes; loudness changed one clip; Ollama scored almost every candidate 9, so its ranking was near arbitrary; Haiku gave sensible reasons. B ran at the same time as C, so its time may include some CPU noise.

Blind review (13 merged clips, mode hidden): the user found **no clip viral**.

## Round 2: virality rubric and audio reactions (N = 5 each, 20 to 60 s)
- Reactions from the audio (2 s): 128 strong loudness jumps in 7165 s (about one per minute), 40 with a shout or laughter-like timbre (rough heuristic, no ground truth).
- Re-transcription without the voice filter of the 20 strongest reaction windows: 370 s, 1224 words, noisy and partly garbled.
- R2-A rules from reactions only: 72 ms.
- R2-C Haiku with an explicit virality rubric (hook in 3 s, self-contained story, payoff, strong emotion, quotable line) and reaction markers: 169 s, US$ 0.027 reported by the CLI. It scored its 16 candidates from 2 to 4, one at 6, and said the transcript is too fragmented to judge a story and the markers say "loud" but not what happened.

Blind review (9 merged clips): the user again found **no viral clip**, and noted that this live itself may have few viral moments.

## Round 3: visual analysis (2026-11-30)
- Scene changes with ffmpeg (320 px, 5 fps): 129 s for the 2 h live, only 52 changes above 0.35; this live is mostly continuous movement, so candidates leaned on the audio reactions.
- 15 candidate windows of 40 s from reactions, scene changes and speech; 4 frames each at 480 px.
- Claude Haiku with images (CLI with read access only to a scratch folder of frames; text and low-resolution frames only, with the user's consent): 209 s (about 14 s per candidate), US$ 0.039 reported by the CLI; scores 2 to 4. It described the screen correctly (map, house, overlays) and noticed when the speech did not match the images.
- Local `qwen3.5:4b` with images: 19.7 min (about 79 s per candidate), scores 3 to 6 without separating candidates.
- Blind review (7 merged clips): the user again found **no viral clip**.

Reading: images are cheap and make the description and title of a clip accurate, but they do not rank virality. The recommendation stands; for EP-28.03 the default engine is Claude Haiku with text only, and frames are an off-by-default option used to describe what happens in a suggested clip.

## Limits of the measurement
- One live of one kind (gameplay with sparse speech). A talk-heavy live (podcast, interview, reaction to news) may behave very differently.
- The judge is one person, with no reference list of good moments; "viral" was judged by eye.
- Costs come from the CLI's own report; the official pricing page was not checked.
- Ollama memory peak is not reliable.

## Recommendation (closes the decision before EP-28.03 is detailed)
1. **Manual marking first** (EP-28.04, delivered) and batch clips next (EP-28.05). The person chooses; the system produces.
2. **Do not build text-only suggestion as the main path** for gameplay lives. Neither local rules, local Ollama nor a cheap external model found viral clips; Ollama on this CPU is also the slowest and least discriminating.
3. **Use audio reactions only as a guide on the timeline** (they are cheap and local), not as a ranking.
4. **If suggestion comes back (EP-28.03)**, the next study should either look at the picture (frames around the reaction peaks with a vision model, text and images only with consent) or use audience signals (EP-34). It should also be tried on a talk-heavy live before any decision.
5. When an external model is used, Claude Haiku through the engines layer is fast (about 1 min per hour of live) and cheap (cents per live) and gave the most sensible reasons; it stays opt-in, text only.
