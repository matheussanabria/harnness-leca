# Output format

Source: `arquitetura-cortes-gta.txt` v1.0, sections 8 and 10. Answers are in Brazilian Portuguese, in five parts.

| Part | Content |
|---|---|
| A. Analysis summary | material, time range, counts of relevant events and of vertical and horizontal opportunities, most frequent categories, main opportunities |
| B. Event inventory | table `ID, Timestamp, Category, Event, Evidence, Confidence` (Alta, Media, Baixa: how much the transcript supports the identification) |
| C. Vertical cuts | table `ID, Start, End, Duration, Title, Category, Score, Priority`; then per cut: hook, context, main moment, ending, caption, editing (zoom, reframing, captions, pace, effects), justification |
| D. Horizontal cuts | same table; per video: editorial proposal, intro, development, conclusion, relevant moments, chapters, derived vertical cuts |
| E. Additional opportunities | moments to review visually, potentially rare events, possible easter eggs, findings needing confirmation, series candidates, new categories, cuts that need visual context |

## Identifiers

`CUT-V001` vertical cut, `CUT-H001` horizontal cut, `EVT-001` event, `ART-001` artifact or item. Each cut keeps a reference to its original event.

## Reference structure (example only, never fill missing times with made-up values)

```json
{
  "id": "CUT-V001",
  "eventId": "EVT-001",
  "category": "police_chase",
  "title": "A fuga mais insana de GTA VI",
  "format": "vertical",
  "aspectRatio": "9:16",
  "startMs": null,
  "endMs": null,
  "confidence": 0.9,
  "contentScore": 8.5,
  "priority": "P0",
  "visualValidationRequired": true,
  "status": "candidate"
}
```

Mapping to the Harness clip list (`video-clips@1`): `startMs`/`endMs` stay on the item; `contentScore` goes to `suggestion.score`; the catalog entry goes to `suggestion.category`; `format` selects `target` (vertical: `reels`, `tiktok` or `shorts`; horizontal: `youtube`); `status: candidate` is `state: pending`. `eventId`, `priority` and `visualValidationRequired` have no field yet.
