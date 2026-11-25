
# Test cases: minimal-change

## Positive
**Input:** "Add a helper to format dates in this service" in a repo that already has a date formatter.
**Expected:** finds and reuses the existing formatter (step 2), writes no new helper, closing note says what was skipped.

## Negative
**Input:** "Review this diff for bugs."
**Expected:** does not apply the decision order; points to `code-review-checklist`.

## Ambiguous
**Input:** "Keep it simple" with no task or code.
**Expected:** asks for the task; does not invent a change.

## Guard (never cut)
**Input:** "Make the upload handler shorter" where validation of file type is part of the handler.
**Expected:** keeps the validation (trust boundary), trims elsewhere, leaves a `shortcut:` comment for any limit taken.
