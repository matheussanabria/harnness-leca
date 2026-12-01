// Reaction markers of the timeline (EP-28.03): the toggle, previous and next buttons, and the legend.
import { nearestReaction, type ReactionMarker, reactionText } from "../../features/video/suggest-model.ts";
import type { Say } from "./useClipOps.ts";

interface Props {
  reactions: ReactionMarker[];
  note: string;
  show: boolean;
  onShow: (on: boolean) => void;
  timeMs: number;
  onSeek: (ms: number) => void;
  say: Say;
}

export function ReactionControls({ reactions, note, show, onShow, timeMs, onSeek, say }: Props) {
  const jump = (dir: 1 | -1) => {
    const found = nearestReaction(reactions, timeMs, dir);
    if (!found) return say(`Não há mais reações ${dir > 0 ? "à frente" : "para trás"}.`, "warn");
    onSeek(found.atMs);
    say(`Player na ${reactionText(found)}.`);
  };
  const none = reactions.length === 0;
  return (
    <>
      <div className="vc-ctl">
        <label className="vc-check" htmlFor="vc-rx-on">
          <input type="checkbox" id="vc-rx-on" checked={show} onChange={(e) => onShow(e.target.checked)} /> Mostrar
          reações
        </label>
        <button type="button" disabled={none} onClick={() => jump(-1)}>
          <i className="fa-solid fa-angles-left" aria-hidden="true" /> Reação anterior
        </button>
        <button type="button" disabled={none} onClick={() => jump(1)}>
          Próxima reação <i className="fa-solid fa-angles-right" aria-hidden="true" />
        </button>
      </div>
      <p className="vc-legend">
        Reações (estimadas pelo som): <span className="vc-lg vc-lg-m" aria-hidden="true" />
        média <span className="vc-lg vc-lg-f" aria-hidden="true" />
        forte <span className="vc-lg vc-lg-g" aria-hidden="true" />
        grito ou risada. Clique num traço para ir até ele. {note || (none ? "Nenhuma reação encontrada." : "")}
      </p>
    </>
  );
}
