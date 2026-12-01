// Sticky footer of the "Recortes" step: save state, the approval button and the summary dialog.
import { useRef } from "react";
import { type Clip, clipWarnings } from "../../features/video/clips-model.ts";
import { BatchDialog } from "./BatchDialog.tsx";
import type { SaveState } from "./useClips.ts";

interface Props {
  items: Clip[];
  save: SaveState;
  saveMessage: string;
  source: string;
  onRetry: () => void;
  /** Starts the batch; true when it started, false when the server refused (the dialog shows why). */
  onConfirm: () => Promise<boolean>;
  refusal: string;
  busy: boolean;
  onOpen: () => void;
  /** Why the files cannot be generated yet; empty when they can. */
  locked?: string;
}

const SAVE_TEXT: Record<SaveState, string> = {
  idle: "",
  pending: "Alterações ainda não salvas…",
  saving: "Salvando…",
  saved: "Lista salva.",
  stale: "",
  error: "",
};

export function ClipsFooter({
  items,
  save,
  saveMessage,
  source,
  onRetry,
  onConfirm,
  refusal,
  busy,
  onOpen,
  locked = "",
}: Props) {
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
        <span className="vp-mute">{locked || hint}</span>{" "}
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
        disabled={!list.length || !!locked}
        onClick={() => {
          onRetry();
          onOpen();
          dialog.current?.showModal();
        }}
      >
        <i className="fa-solid fa-check" aria-hidden="true" /> Aprovar lista e gerar {list.length}{" "}
        {plural(list.length, "recorte", "recortes")}
      </button>
      <BatchDialog
        dialogRef={dialog}
        source={source}
        list={warned}
        pending={items.filter((c) => c.state === "pending")}
        refusal={refusal}
        busy={busy}
        onClosed={() => go.current?.focus()}
        onGo={() => void onConfirm().then((started) => started && dialog.current?.close())}
      />
    </div>
  );
}
