// "Camadas" section of the side panel (EP-26.10), after the prototype layer tree: the parts of the selected slide in
// drawing order, each with show/hide, the body parts with up/down, and a click that points the part out on the slide.
import { BODY_ORDER, bodyOrder, moveBodyPart, toggleHidden } from "../../features/carousel/chrome.ts";
import type { BodyPart, CarouselData, Slide, SlidePart } from "../../features/carousel/types.ts";

const INFO: Record<SlidePart, { name: string; icon: string; selector: string }> = {
  topo: { name: "Topo", icon: "fa-arrows-up-to-line", selector: ".s-top" },
  icone: { name: "Ícone", icon: "fa-icons", selector: ".s-icone" },
  titulo: { name: "Título", icon: "fa-heading", selector: ".s-titulo" },
  linha: { name: "Linha de destaque", icon: "fa-minus", selector: ".s-linha" },
  blocos: { name: "Blocos", icon: "fa-table-cells-large", selector: ".s-blocos" },
  texto: { name: "Texto", icon: "fa-align-left", selector: ".s-texto" },
  chips: { name: "Etiquetas", icon: "fa-tags", selector: ".s-chips" },
  rodape: { name: "Rodapé", icon: "fa-arrows-down-to-line", selector: ".s-base" },
};
const FLASH_MS = 1200;

/** Parts with nothing to draw on this slide are listed, dimmed, so the order still makes sense. */
function isEmpty(slide: Slide, part: SlidePart): boolean {
  if (part === "icone") return !slide.icone;
  if (part === "blocos") return !slide.blocos.length;
  if (part === "chips") return !slide.chips.length;
  return false;
}

/** Outlines the part on the painted slide for a moment (and focuses it when it is a text field). */
function pointOut(index: number, part: SlidePart): void {
  const el = document.querySelector<HTMLElement>(`[data-slide-index="${index}"] ${INFO[part].selector}`);
  if (!el) return;
  el.classList.add("is-layer-flash");
  setTimeout(() => el.classList.remove("is-layer-flash"), FLASH_MS);
  if (el.isContentEditable) el.focus();
}

interface Props {
  data: CarouselData;
  index: number;
  repaint: (next: CarouselData) => void;
}

export function LayersSection({ data, index, repaint }: Props) {
  const slide = data.slides[index];
  if (!slide) return null;
  const order: SlidePart[] = ["topo", ...bodyOrder(slide), "rodape"];
  const row = (part: SlidePart) => {
    const hidden = !!slide.ocultar?.includes(part);
    const body = (BODY_ORDER as readonly SlidePart[]).includes(part);
    const at = order.indexOf(part);
    const move = (delta: -1 | 1) => repaint(moveBodyPart(data, index, part as BodyPart, delta));
    return (
      <li
        key={part}
        className={`carousel-layer${hidden ? " is-hidden" : ""}${isEmpty(slide, part) ? " is-empty" : ""}`}
      >
        <button type="button" className="carousel-layer__name" onClick={() => pointOut(index, part)}>
          <i className={`fa-solid ${INFO[part].icon}`} aria-hidden="true" /> {INFO[part].name}
          {isEmpty(slide, part) ? <small> (vazio)</small> : null}
        </button>
        {body ? (
          <>
            <button
              type="button"
              className="carousel-btn"
              aria-label={`Subir ${INFO[part].name}`}
              disabled={at <= 1}
              onClick={() => move(-1)}
            >
              <i className="fa-solid fa-arrow-up" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="carousel-btn"
              aria-label={`Descer ${INFO[part].name}`}
              disabled={at >= order.length - 2}
              onClick={() => move(1)}
            >
              <i className="fa-solid fa-arrow-down" aria-hidden="true" />
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="carousel-btn"
          aria-label={`${hidden ? "Mostrar" : "Esconder"} ${INFO[part].name}`}
          aria-pressed={!hidden}
          onClick={() => repaint(toggleHidden(data, index, part))}
        >
          <i className={`fa-solid ${hidden ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
        </button>
      </li>
    );
  };
  return (
    <fieldset>
      <legend>Camadas (slide {index + 1})</legend>
      <ul className="carousel-layers">{order.map(row)}</ul>
      <p className="carousel-panel__hint">
        Esconder vale só para este slide. Clique no nome para achar a camada no slide.
      </p>
    </fieldset>
  );
}
