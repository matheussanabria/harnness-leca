# Editorial scoring

Source: `arquitetura-cortes-gta.txt` v1.0, section 7 (complete text received on 2026-12-04).

Each opportunity gets a 0 to 10 grade per indicator:

| Indicator | Weight |
|---|---:|
| Surprise potential | 20% |
| Presumed visual impact | 20% |
| Narrative potential | 15% |
| Rarity or curiosity | 15% |
| Share potential | 15% |
| Search relevance | 15% |

Content Score = sum of (grade x weight), 0 to 10. Stored in `suggestion.score` (rounded to one decimal).

| Priority | Score | Meaning |
|---|---|---|
| P0 | 8.0 to 10 | top priority |
| P1 | 6.0 to 7.9 | good opportunity |
| P2 | 4.0 to 5.9 | complementary content |
| P3 | below 4.0 | low priority |

Rules:

- The score is an editorial judgement, not a view forecast.
- Do not give a high visual-impact grade without visual evidence or a sufficient description; a transcript alone caps that indicator and the clip is marked `VALIDACAO VISUAL NECESSARIA`.
- Items created by hand before the score existed carry a provisional `score` of 5 and say so in `reason`; recompute them when reviewed.
