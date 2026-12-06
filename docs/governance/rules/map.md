# Rules: file map (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-10 Update the map in the same task
- Rule: When creating, moving, splitting or removing files, update the map in the same task (path and what the file does, in the row of the matching area). A task that creates files is done only when its map row exists. The row goes in the area file under `docs/mapa/`, not in `MAPA.md`.
- Scope: all projects (GI) / repo (CL, PI). Reason: save tokens when locating code (CL:15). Checked: scripts/pre-commit.js:104 blocks new files absent from the map; `node tools/mapa.js check`.
- Status: OPEN, see C1 (GI:9 still says to edit `MAPA.md`).
- Sources: CL:25; GI:9; PI:10.

### R-11 Map structure and limits
- Rule: `MAPA.md` is only the entry point (up to 4 KB). Detail lives in `docs/mapa/<domain>/<module>/<feature>.md` (up to 8 KB, frontmatter `domain/module/feature/summary/paths/keywords/updated`). Locate with `node tools/mapa.js find <path|keywords>`, validate with `node tools/mapa.js check`, run `node tools/mapa.js build --write` after creating a new map file.
- Scope: repo. Reason: not stated. Checked: tools/lib/mapa/check.js:10 (size limits), tools/lib/mapa/frontmatter.js (frontmatter).
- Sources: CL:25.

### R-12 Locate through the map, no broad scans
- Rule: Find code through the map before reading anything; do not scan the repository broadly.
- Scope: harness-leca. Reason: token economy (CL:15, EC:46). Checked: manual.
- Sources: PI:10; AG:40; EC:46.
