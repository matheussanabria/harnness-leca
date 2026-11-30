// "Cancelar lote" with a confirmation: the clip in progress stops, the next ones are cancelled, finished ones stay.
import { useRef } from "react";

export function BatchCancel({ onCancel }: { onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button" className="vb-danger" ref={opener} onClick={() => dialog.current?.showModal()}>
        <i className="fa-solid fa-ban" aria-hidden="true" /> Cancelar lote
      </button>
      <dialog
        ref={dialog}
        className="vc-dialog"
        aria-labelledby="vb-cancel-title"
        onClose={() => opener.current?.focus()}
      >
        <h2 id="vb-cancel-title">Cancelar o lote?</h2>
        <p>
          O recorte em andamento para e os seguintes ficam cancelados. Nenhum arquivo parcial fica em <b>saída/</b>. Os
          já prontos são mantidos.
        </p>
        <div className="vp-row vc-dialog-acts">
          <button type="button" onClick={() => dialog.current?.close()}>
            Continuar o lote
          </button>
          <button
            type="button"
            className="vb-danger"
            onClick={() => {
              dialog.current?.close();
              onCancel();
            }}
          >
            Cancelar lote
          </button>
        </div>
      </dialog>
    </>
  );
}
