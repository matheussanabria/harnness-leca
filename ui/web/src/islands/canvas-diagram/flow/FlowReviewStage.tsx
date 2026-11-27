// Wraps the editor workspace while a chat change is under review: tabs "Atual" and "Como ficaria" and, on the second,
// a read-only picture of the flow as accept would leave it (the same SVG the export uses), over the real canvas.
import { useEffect, useMemo, useState } from "react";
import { flowToSvg } from "../../../features/flow/toSvg.ts";
import type { FlowChat } from "./useFlowChatBridge.ts";

function AfterPicture({ chat, dark }: { chat: FlowChat; dark: boolean }) {
  const { placed } = chat;
  const url = useMemo(
    () => (placed ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(flowToSvg(placed, { dark }))}` : ""),
    [placed, dark],
  );
  if (!placed) {
    return (
      <p className="flow-review__wait" role="status">
        <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> Preparando o desenho
      </p>
    );
  }
  return <img className="flow-review__after" src={url} alt="Como o fluxo ficaria depois de aceitar" />;
}

export function FlowReviewStage({
  chat,
  dark,
  children,
}: {
  chat: FlowChat;
  dark: boolean;
  children: React.ReactNode;
}) {
  const [view, setView] = useState<"now" | "after">("now");
  const { review } = chat;
  // A new review always starts on the drawing the person already knows.
  useEffect(() => {
    if (review) setView("now");
  }, [review]);

  return (
    <>
      {review && (
        <div className="chat-review__tabs" role="tablist" aria-label="Qual desenho ver">
          <span>Desenho:</span>
          {(["now", "after"] as const).map((which) => (
            <button
              key={which}
              type="button"
              role="tab"
              aria-selected={view === which}
              className="diagram-btn"
              onClick={() => setView(which)}
            >
              {which === "now" ? "Atual" : "Como ficaria"}
            </button>
          ))}
        </div>
      )}
      <div className="flow-review__stage">
        {children}
        {review && view === "after" && (
          <div className="flow-review__overlay">
            <AfterPicture chat={chat} dark={dark} />
          </div>
        )}
      </div>
    </>
  );
}
