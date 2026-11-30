// Sticky footer of the "Recortes" step: save state, the approval button and the summary dialog.
import { useRef } from "react";
import { type Clip, clipWarnings, secondsText } from "../../features/video/clips-model.ts";
import { TARGETS } from "../../features/video/model.ts";
import type { SaveState } from "./useClips.ts";

interface Props {
  items: Clip[];
  save: SaveState;
  saveMessage: string;
  source: string;
  onRetry: () => void;
  onConfirm: () => void;
}

const SAVE_TEXT: Record<SaveState, string> = {
  idle: "",
  pending: "Alterações ainda não salvas…",
  saving: "Salvando…",
  saved: "Lista salva.",
  stale: "",
  error: "",
};

export function ClipsFooter({ items, save, saveMessage, source, onRetry, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const list = items.filter((c) => c.state === "accepted");
  const warned = list.map((c) => ({ c, w: clipWarnings(c, c.target, list) }));
  const total = warned.reduce((sum, x) => sum + x.w.length, 0);
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const hint = list.length
    ? `${total ? `${total} ${plural(total, "aviso", "avisos")}: não bloqueiam a aprovação. ` : ""}Você confere a lista antes de gerar.`
    : "Marque ao menos um recorte para aprovar.";
  return (
    <div className="vc-foot">
      <div>
        <span className="vp-mute">{hint}</span>{" "}
        <span className="vp-mute" role="status" aria-live="polite">
          {SAVE_TEXT[save]}
        </span>
        {(save === "error" || save === "stale") && (
          <span className={save === "error" ? "vp-bad" : "vp-warn"} role="alert">
            {saveMessage}{" "}
            {save === "error" && (
              <button type="button" onClick={onRetry}>
                Tentar salvar de novo
              </button>
            )}
          </span>
        )}
      </div>
      <button
        type="button"
        ref={go}
        className="vp-primary"
        disabled={!list.length}
        onClick={() => {
          onRetry();
          dialog.current?.showModal();
        }}
      >
        <i className="fa-solid fa-check" aria-hidden="true" /> Aprovar lista e gerar {list.length}{" "}
        {plural(list.length, "recorte", "recortes")}
      </button>
      <dialog ref={dialog} className="vc-dialog" aria-labelledby="vc-dialog-title" onClose={() => go.current?.focus()}>
        <h2 id="vc-dialog-title">Confirmar a lista</h2>
        <p>
          {list.length} {plural(list.length, "recorte", "recortes")} da fonte <b>{source.replace("bruto/", "")}</b>:
        </p>
        <ul>
          {warned.map(({ c, w }) => (
            <li key={c.id}>
              {c.title || "Sem título"} · {TARGETS.find((t) => t.id === c.target)?.short} ·{" "}
              {secondsText(c.endMs - c.startMs)}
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
        <p className="vp-mute">Gerar os arquivos é a etapa de recortes em lote (EP-28.05); ela ainda não existe.</p>
        <div className="vp-row vc-dialog-acts">
          <button type="button" onClick={() => dialog.current?.close()}>
            Voltar e ajustar
          </button>
          <button
            type="button"
            className="vp-primary"
            onClick={() => {
              dialog.current?.close();
              onConfirm();
            }}
          >
            Confirmar a lista
          </button>
        </div>
      </dialog>
    </div>
  );
}
