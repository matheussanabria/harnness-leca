// What the AI said about a suggested clip: reason, hook in quotes and the engine that produced it.
import type { Suggestion } from "../../features/video/clips-model.ts";
import { entityIcon } from "../../features/video/entity-filter.ts";

export function SuggestedNote({ s }: { s: Suggestion }) {
  return (
    <>
      {s.entities?.map((e) => (
        <span key={e.name} className="vc-ent">
          <i className={`fa-solid ${entityIcon(e.type)}`} aria-hidden="true" /> {e.name}
        </span>
      ))}
      <div className="vc-mute vc-small-text">
        {s.reason} <i className="fa-solid fa-microchip" aria-hidden="true" /> {s.engine} · {s.model}
      </div>
      {s.hook && <blockquote className="vc-hook">“{s.hook}”</blockquote>}
    </>
  );
}
