---
domain: frontend
module: web
feature: video-platform-split
summary: What each destination of a clip generates in the card: one video or the parts past the platform limit (EP-35.07).
paths: [ui/web/src/features/video/platform-split.ts, ui/web/src/islands/video/PlatformOutputs.tsx, tests/video-platform-split-ui.test.js, docs/features/video-quebra-plataforma/**]
keywords: [plataforma, limite, partes, tiktok, reels, destinos, quebra, split, video, EP-35]
updated: 2026-12-06
---
# Video platform split (card)

| File | Responsibility |
|---|---|
| `ui/web/src/features/video/platform-split.ts` | Pure rule: videos per destination (fewest parts that fit the limit, up to 6, horizontal never split); same count as the server. |
| `ui/web/src/islands/video/PlatformOutputs.tsx` | Card block "1 video" or "N partes de ate X s" per destination, with the leftover warning; shown with more than one destination or a split. |
| `tests/video-platform-split-ui.test.js` | The card count equals the parts the server plans. |
