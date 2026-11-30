// Summary dialog of "Aprovar lista e gerar N recortes" (EP-28.05): what is rendered, what stays out, the estimate,
// and the server's refusal as an inline error. Nothing is generated until the person confirms here.
import type { RefObject } from "react";
import { estimateText } from "../../features/video/batch-model.ts";
import { type Clip, type ClipWarning, secondsText } from "../../features/video/clips-model.ts";
import { TARGETS } from "../../features/video/model.ts";

interface Props {
  dialogRef: RefObject<HTMLDialogElement | null>;
  source: string;
  list: { c: Clip; w: ClipWarning[] }[];
  pending: Clip[];
  refusal: string;
  busy: boolean;
  onGo: () => void;
  onClosed: () => void;
}

const short = (id: string) => TARGETS.find((t) => t.id === id)?.short ?? id;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function BatchDialog({ dialogRef, source, list, pending, refusal, busy, onGo, onClosed }: Props) {
  const total = list.reduce((sum, x) => sum + x.w.length, 0);
  const ms = list.reduce((sum, x) => sum + (x.c.endMs - x.c.startMs), 0);
  const label = `${list.length} ${plural(list.length, "recorte", "recortes")}`;
  return (
    <dialog ref={dialogRef} className="vc-dialog" aria-labelledby="vc-dialog-title" onClose={onClosed}>
      <h2 id="vc-dialog-title">Aprovar lista e gerar {label}</h2>
      <p>
        Da fonte <b>{source.replace("bruto/", "")}</b>, cada recorte vira um arquivo próprio, com legenda das palavras
        já transcritas:
      </p>
      <ul>
        {list.map(({ c, w }) => (
          <li key={c.id}>
            {c.title || "Sem título"} · {short(c.target)} · {secondsText(c.endMs - c.startMs)}
            {w.map((x) => (
              <div key={x.code + (x.otherId ?? "")} className="vp-warn vc-small">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {x.message}
              </div>
            ))}
          </li>
        ))}
      </ul>
      {total > 0 && (
        <p className="vp-warn">
          <i className="fa-solid fa-circle-info" aria-hidden="true" /> {total} {plural(total, "aviso", "avisos")} na
          lista. Avisos não bloqueiam a aprovação: você decide.
        </p>
      )}
      {pending.length > 0 && (
        <>
          <p className="vp-mute vb-flush">
            <b>Fica de fora</b> (sugestão ainda pendente):
          </p>
          <ul className="vp-mute">
            {pending.map((c) => (
              <li key={c.id}>
                {c.title || "Candidato do sistema"} · {short(c.target)} · {secondsText(c.endMs - c.startMs)}
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        <i className="fa-solid fa-hourglass-half" aria-hidden="true" /> Estimativa: {estimateText(ms)}.
      </p>
      {refusal && (
        <p className="vp-bad" role="alert">
          <i className="fa-solid fa-circle-xmark" aria-hidden="true" /> {refusal}
        </p>
      )}
      <div className="vp-row vc-dialog-acts">
        <button type="button" onClick={() => dialogRef.current?.close()}>
          Voltar e ajustar
        </button>
        <button type="button" className="vp-primary" disabled={busy} onClick={onGo}>
          <i className={`fa-solid ${busy ? "fa-spinner fa-spin" : "fa-check"}`} aria-hidden="true" /> Gerar {label}
        </button>
      </div>
    </dialog>
  );
}
