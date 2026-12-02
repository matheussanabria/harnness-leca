// Fine adjustment of one clip: start and end, in steps of 1, 5 and 10 seconds or snapped to the nearest word.
import type { Edge } from "../../features/video/clips-model.ts";
import { NUDGE_SECONDS, stepName, stepText } from "../../features/video/nudge-steps.ts";

interface Props {
  clipId: string;
  onMove: (id: string, edge: Edge, deltaMs: number) => void;
  onSnap: (id: string, edge: Edge) => void;
}

const EDGES: { edge: Edge; name: string }[] = [
  { edge: "start", name: "Início" },
  { edge: "end", name: "Fim" },
];

export function ClipNudges({ clipId, onMove, onSnap }: Props) {
  return (
    <div className="vc-nudges">
      {EDGES.map((e) => (
        <fieldset key={e.edge}>
          <legend>{e.name}</legend>
          {NUDGE_SECONDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={stepName(e.edge, s)}
              onClick={() => onMove(clipId, e.edge, s * 1000)}
            >
              {stepText(s)}
            </button>
          ))}
          <button
            type="button"
            aria-label={`Encaixar ${e.name.toLowerCase()} na palavra`}
            onClick={() => onSnap(clipId, e.edge)}
          >
            <i className="fa-solid fa-magnet" aria-hidden="true" /> Palavra
          </button>
        </fieldset>
      ))}
    </div>
  );
}
