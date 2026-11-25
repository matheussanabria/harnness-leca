// Cover hooks dialog (EP-26.06): current cover, up to five variations, and angle pickers to generate more.
import { useEffect, useRef, useState } from "react";
import { MAX_COVERS } from "../../features/carousel/covers.ts";
import { ANGLES, findAngle } from "../../features/carousel/library/funnel.ts";
import { htmlToText } from "../../features/carousel/sanitize.ts";
import type { CarouselData, CoverVariant } from "../../features/carousel/types.ts";

interface Props {
  open: boolean;
  data: CarouselData;
  onClose: () => void;
  onUse: (id: string) => void;
  onRemove: (id: string) => void;
  onFromAngles: (angleIds: string[]) => void;
  onAskChat: (angleIds: string[]) => void;
}

const LIMIT = 70;
const ORIGIN: Record<CoverVariant["origem"], string> = { chat: "chat", molde: "molde", anterior: "capa anterior" };
const brDate = (iso: string): string => iso.split("-").reverse().join("/");

function Count({ text }: { text: string }) {
  const n = text.length;
  return (
    <span
      className={n > LIMIT ? "carousel-covers__count carousel-covers__over" : "carousel-covers__count"}
    >{`${n}/${LIMIT}`}</span>
  );
}

export function CoverDialog({ open, data, onClose, onUse, onRemove, onFromAngles, onAskChat }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const briefAngle = data.meta.briefing?.angulo;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setChecked(findAngle(briefAngle) ? [briefAngle as string] : ANGLES.slice(0, 2).map((a) => a.id));
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, briefAngle]);

  const toggle = (id: string) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const covers = data.meta.capas ?? [];
  const current = htmlToText(data.slides[0]?.titulo ?? "");
  const none = checked.length === 0;

  return (
    <dialog ref={ref} className="carousel-dialog" aria-labelledby="carouselCoversTitle" onClose={onClose}>
      <h3 id="carouselCoversTitle">Ganchos da capa</h3>
      <p className="carousel-covers__current">
        <strong>Capa atual:</strong> {current || "sem título"} <Count text={current} />
      </p>
      <h4>{`Variações (${covers.length} de ${MAX_COVERS})`}</h4>
      {covers.length === 0 ? (
        <p className="carousel-dialog__hint">Nenhuma variação ainda. Gere pelos moldes ou peça ao chat.</p>
      ) : (
        <ul className="carousel-covers__list">
          {covers.map((c) => {
            const title = htmlToText(c.titulo);
            const angle = findAngle(c.angulo);
            return (
              <li key={c.id} className="carousel-covers__item">
                <p>
                  {title} <Count text={title} />
                </p>
                <p className="carousel-covers__meta">
                  {angle ? `${angle.name} · ` : ""}
                  {ORIGIN[c.origem]}
                  {c.usadaEm ? ` · usada em ${brDate(c.usadaEm)}` : ""}
                </p>
                <div className="carousel-covers__actions">
                  <button type="button" className="carousel-btn carousel-btn--primary" onClick={() => onUse(c.id)}>
                    <i className="fa-solid fa-check" aria-hidden="true" /> Usar esta capa
                  </button>
                  <button
                    type="button"
                    className="carousel-btn"
                    aria-label="Remover variação"
                    onClick={() => onRemove(c.id)}
                  >
                    <i className="fa-solid fa-trash" aria-hidden="true" /> Remover
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <fieldset className="carousel-covers__angles">
        <legend>Ângulos</legend>
        {ANGLES.map((a) => (
          <label key={a.id}>
            <input type="checkbox" checked={checked.includes(a.id)} onChange={() => toggle(a.id)} /> {a.name}
          </label>
        ))}
      </fieldset>
      <menu>
        <button type="button" className="carousel-btn" onClick={onClose}>
          Fechar
        </button>
        <button type="button" className="carousel-btn" disabled={none} onClick={() => onFromAngles(checked)}>
          <i className="fa-solid fa-layer-group" aria-hidden="true" /> Gerar pelos moldes
        </button>
        <button
          type="button"
          className="carousel-btn carousel-btn--primary"
          disabled={none}
          onClick={() => {
            onAskChat(checked);
            onClose();
          }}
        >
          <i className="fa-solid fa-comments" aria-hidden="true" /> Pedir ao chat
        </button>
      </menu>
      <p className="carousel-dialog__hint">
        Usar troca a capa e guarda a anterior na lista, para comparar depois. O desfazer volta.
      </p>
    </dialog>
  );
}
