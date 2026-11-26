// Right pane of the editor. While a chat change is under review the person can flip between the drawing of the open
// diagram ("Atual") and the drawing the change would produce ("Como ficaria"), which is rendered by its own engine.
import { useEffect, useState } from "react";
import type { PreviewState } from "../../features/diagram/preview.ts";
import type { DiagramTheme } from "../../features/diagram/types.ts";
import { PreviewPane } from "./PreviewPane";
import type { ReadyReview } from "./useDiagramChat.ts";
import { usePreview } from "./usePreview";

function AfterPane({ id, source, theme }: { id: string; source: string; theme: DiagramTheme }) {
  const after = usePreview(`${id}:after`, source, theme);
  return <PreviewPane state={after.state} />;
}

export function ReviewPreview({
  review,
  current,
  theme,
  boardId,
}: {
  review: ReadyReview | null;
  current: PreviewState | null;
  theme: DiagramTheme;
  boardId: string;
}) {
  const [view, setView] = useState<"now" | "after">("now");
  // A new review always starts on the drawing the person already knows.
  useEffect(() => {
    if (review) setView("now");
  }, [review]);

  if (!review) return <PreviewPane state={current} />;
  return (
    <div className="chat-review__preview">
      <div className="chat-review__tabs" role="tablist" aria-label="Qual desenho ver">
        <span>Prévia:</span>
        <button
          type="button"
          role="tab"
          aria-selected={view === "now"}
          className="diagram-btn"
          onClick={() => setView("now")}
        >
          Atual
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "after"}
          className="diagram-btn"
          onClick={() => setView("after")}
        >
          Como ficaria
        </button>
      </div>
      {view === "after" ? (
        <AfterPane id={boardId} source={review.after} theme={theme} />
      ) : (
        <PreviewPane state={current} />
      )}
    </div>
  );
}
