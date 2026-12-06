# Clip validation and reliability

Source: `arquitetura-cortes-gta.txt` v1.0, sections 5.1 and 9 (mandatory).

## Checks before a candidate is offered

- The span is inside the source duration and start is before end.
- The hook is a quote or an action present in the transcript.
- Previous and following context are inside the span or flagged.
- It is not a near-duplicate of another candidate (different editorial purpose).
- Claims about the game are in the profile `SOURCES.md` or marked as inferred.
- Duration warnings (15 to 60 s vertical preferred) are advisory, never a block.

## Reliability rules

1. Do not invent events or timestamps. Without a precise timestamp write `TIMESTAMP NAO DISPONIVEL - localizar manualmente na gravacao`.
2. Do not present theories as facts, and do not call an event an easter egg without enough evidence.
3. A spoken line alone does not prove a visual event.
4. Do not suggest cuts that lose needed context, and do not create dozens of redundant cuts.
5. Do not drop funny moments only because they are outside the official categories; rarity is not editorial quality.
6. Do not assume everything mentioned is visible in the recording.
7. Mark each event as observed, narrated by the player, or inferred. When the transcript does not allow a conclusion, say so.

## Evidence labels

A transcript gives linguistic and temporal information only. It cannot confirm an object's look, a character's position, a collectible's existence, an uncommented explosion, a camera change, a silent action or a scenery detail.

- Possible visual event: `VALIDACAO VISUAL NECESSARIA`.
- Only a verbal mention: `IDENTIFICADO POR FALA - NAO CONFIRMADO VISUALMENTE`.
