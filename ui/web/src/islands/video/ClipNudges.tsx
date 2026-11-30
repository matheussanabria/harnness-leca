// Fine adjustment of one clip: start and end, one second at a time or snapped to the nearest word.
import type { Edge } from "../../features/video/clips-model.ts";

interface Props {
  clipId: string;
  onMove: (id: string, edge: Edge, deltaMs: number) => void;
  onSnap: (id: string, edge: Edge) => void;
}

const EDGES: { edge: Edge; name: string; before: string; after: string }[] = [
  { edge: "start", name: "Início", before: "Início 1 segundo antes", after: "Início 1 segundo depois" },
  { edge: "end", name: "Fim", before: "Fim 1 segundo antes", after: "Fim 1 segundo depois" },
];

export function ClipNudges({ clipId, onMove, onSnap }: Props) {
  return (
    <div className="vc-nudges">
      {EDGES.map((e) => (
        <fieldset key={e.edge}>
          <legend>{e.name}</legend>
          <button type="button" aria-label={e.before} onClick={() => onMove(clipId, e.edge, -1000)}>
            −1 s
          </button>
          <button type="button" aria-label={e.after} onClick={() => onMove(clipId, e.edge, 1000)}>
            +1 s
          </button>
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
