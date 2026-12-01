// What the AI said about a suggested clip: reason, hook in quotes and the engine that produced it.
import type { Suggestion } from "../../features/video/clips-model.ts";

export function SuggestedNote({ s }: { s: Suggestion }) {
  return (
    <>
      <div className="vc-mute vc-small-text">
        {s.reason} <i className="fa-solid fa-microchip" aria-hidden="true" /> {s.engine} · {s.model}
      </div>
      {s.hook && <blockquote className="vc-hook">“{s.hook}”</blockquote>}
    </>
  );
}
