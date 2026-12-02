// Tabs Vertical and Horizontal and the destination chips of an open clip card (EP-37.03).
import type { Clip } from "../../features/video/clips-model.ts";
import { destinationsOf, durationNotes, toggleDestination } from "../../features/video/destinations.ts";
import { TARGETS } from "../../features/video/model.ts";
import type { ClipOps } from "./useClipOps.ts";

export type Kind = "v" | "h";

interface Props {
  clip: Clip;
  kind: Kind;
  onKind: (kind: Kind) => void;
  ops: ClipOps;
}

const TABS: { kind: Kind; label: string; icon: string }[] = [
  { kind: "v", label: "Vertical", icon: "fa-mobile-screen" },
  { kind: "h", label: "Horizontal", icon: "fa-tv" },
];

export function DestinationPanel({ clip, kind, onKind, ops }: Props) {
  const marked = destinationsOf(clip).map((d) => d.target);
  const notes = durationNotes(clip);
  return (
    <div className="vce-dest">
      <div className="vce-tabs" role="tablist" aria-label="Tipo de recorte">
        {TABS.map((t) => (
          <button
            key={t.kind}
            type="button"
            role="tab"
            aria-selected={kind === t.kind}
            className="vce-tab"
            onClick={() => onKind(t.kind)}
          >
            <i className={`fa-solid ${t.icon}`} aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>
      <fieldset className="vc-chips" aria-label="Destinos do tipo">
        {TARGETS.filter((t) => t.horizontal === (kind === "h")).map((t) => (
          <button
            key={t.id}
            type="button"
            className="vc-chip"
            aria-pressed={marked.includes(t.id)}
            onClick={() => {
              const next = toggleDestination(clip, t.id);
              if (next) ops.patch(clip.id, next);
            }}
          >
            <i className={`fa-solid ${marked.includes(t.id) ? "fa-square-check" : "fa-square"}`} aria-hidden="true" />{" "}
            {t.short}
          </button>
        ))}
      </fieldset>
      <p className="vp-mute vc-small">
        <i className="fa-solid fa-film" aria-hidden="true" /> Vai gerar {marked.length} arquivo
        {marked.length === 1 ? "" : "s"}: {marked.map((id) => TARGETS.find((t) => t.id === id)?.short ?? id).join(", ")}
        .
      </p>
      {notes.map((n) => (
        <div key={n} className="vc-warnline" role="note">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
          <span>{n}</span>
        </div>
      ))}
    </div>
  );
}
