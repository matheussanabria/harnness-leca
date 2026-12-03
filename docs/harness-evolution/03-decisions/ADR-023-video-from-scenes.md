# ADR-023: A generated video is a list of scenes, compiled to an Atelier screen and a motion@1 timeline

- Status: accepted (EP-30, story 30.01, 2026-12-02)
- Date: 2026-12-02
- Related: ADR-018 (motion@1), ADR-021 (recorded video editing), EP-30 (video from scratch), EP-24 (motion design)

## Context
EP-24 animates the elements of one Atelier screen and exports it as video, but it knows nothing about scenes, blocks or transitions. A study of six reference reels (frame contact sheets plus a Gemini pass on the real files, `projects/harness-leca/context/ep30-visual-references.md`) shows videos made of 9 to 26 scenes of 2 to 6 s. Each scene has a background, one or more animated blocks, a transition and sound cues. If an agent wrote HTML and keyframes directly, nothing would be reusable, validatable or editable by a person.

## Decision
1. **The source of a generated video is `video-scenes@1`**, a declarative document. HTML and `motion@1` are generated from it (story 30.04) and are never edited by hand.
2. **Format:**
   ```json
   { "schema": "video-scenes@1", "title": "...", "format": "9:16", "fps": 30, "style": "editorial",
     "scenes": [
       { "id": "s1", "dur": 4000, "background": "bg-a", "transition_in": "cut",
         "blocks": [ { "type": "kinetic-caption", "props": { "text": "um video por dia", "accentWords": ["dia"] } } ],
         "sfx": [ { "t": 0, "cue": "pop" } ] } ] }
   ```
3. **Limits** (validator `ui/server/services/video-scenes-schema.service.js`): 1 to 40 scenes; each scene 1000 to 10000 ms; total at most 60000 ms (the motion@1 ceiling); 1 to 6 blocks per scene; texts up to 120 characters; 64 KB per document. Formats `9:16`, `1:1`, `16:9`; fps 24, 30 or 60.
4. **Data only.** Block `props` are text, numbers, booleans or short lists. Texts are plain text: no markup, link, script or CSS resource. Block types come from a closed list (the five blocks of story 30.03 for now; later batches extend it). The compiler must also respect the 200-track budget of ADR-018 and says which scene overflows.
5. **Style by token.** A scene names a background token (`bg-a`, `bg-b`, `bg-c`) of a style profile (story 30.02); the validator checks the token against the profile only when a profile is given.
6. **Sound cues are stored, not played.** `sfx[]` keeps `{ t, cue }` with `t` inside the scene; playing them depends on the audio decision (story 30.07) and on the audio export (30.09).
7. **Transitions:** only `cut` in this version (a hard cut, with the background flipping when the token changes). Other transitions arrive with story 30.11.

## Consequences
- The Atelier player, history and export (EP-24) work for a generated video without change, because the compiled output is an ordinary screen plus `.motion.json`.
- The scene list is small (a few KB), so an agent can write and patch it cheaply and a person can edit it in a panel (story 30.12).
- Recompiling the same document must give identical files (deterministic blocks), so the compiled screen is a build artifact.
- The 60 s ceiling is inherited from motion@1. Longer videos need a change to ADR-018 and are out of scope.
- Storage of the document (atomic write, `rev` conflict check) is not in this story: it lands with the compiler (30.04), reusing the motion store.

## Alternatives considered
- **Agent writes HTML and motion@1 directly:** works, but gives no reusable blocks, no style consistency and no way to edit a scene without regenerating the screen.
- **A new player and exporter for scenes:** duplicates EP-24 and loses history and undo.
- **Lottie or an external animation library:** out of scope in ADR-018; adds weight and imperative code that is hard to validate.
