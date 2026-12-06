# Rules: code size, modularity and icons (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-06 File size limit
- Rule: Code files are small and modular. The numbers differ by source (C3): CL 150-250 lines with a hard cap of 300; GI maximum 250-300; AG "preferably up to 200", hard cap "250 to 300". Final text pending the user's choice of one set of numbers.
- Scope: repo / all projects (GI, CL). Reason: small focused files save tokens, avoid hallucination and keep agent reasoning quality (GI:7, AG:25). Checked: manual; no repo-wide gate found in tools/, scripts/, tests/ or .githooks/.
- Sources: CL:23; GI:7; AG:22.

### R-07 No God Files
- Rule: Do not create or grow monolithic files. Do not append code to files already above the cap; add cohesive submodules in subfolders (modules/, services/, components/).
- Scope: all projects. Reason: same as R-06. Checked: manual.
- Sources: CL:23; GI:7; AG:23.

### R-08 Single responsibility
- Rule: Never mix visual rendering/canvas, DOM handling, network/HTTP calls and business rules in one file.
- Scope: all projects (only AG states it in full; CL:23 and GI:7 say "decompose by SRP"). Reason: see R-06. Checked: manual.
- Sources: AG:24; CL:23; GI:7.

### R-09 FontAwesome icons, no emojis
- Rule: No emojis in the UI or in code. All visual and navigation icons are FontAwesome vector icons (`fa-solid` or `fa-regular`, e.g. `<i class="fa-solid fa-..."></i>`).
- Scope: all projects. Reason: not stated. Checked: partly, the HIA answer sensor `emojiRule` (tools/lib/hia/sensors/rules.js:22-25) warns on emojis in code; no commit gate.
- Sources: CL:24; GI:8; AG:26.
