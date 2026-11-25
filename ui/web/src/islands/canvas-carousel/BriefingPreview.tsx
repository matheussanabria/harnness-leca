// Preview of a chosen structure inside the briefing dialog: summary, default length and ordered steps.
import { type Structure, skeletonLength } from "../../features/carousel/library/structures.ts";

export function BriefingPreview({ structure }: { structure: Structure }) {
  return (
    <div className="carousel-briefing__preview">
      <p>{structure.summary}</p>
      <p>
        <b>De {skeletonLength(structure)} slides</b>
      </p>
      <ol>
        {structure.steps.map((st, i) => (
          <li key={`${st.role}-${i}`}>
            <b>{st.role}</b>: {st.guide}
            {st.repeat ? ` (repete ${st.repeat.min} a ${st.repeat.max})` : ""}
          </li>
        ))}
      </ol>
    </div>
  );
}
