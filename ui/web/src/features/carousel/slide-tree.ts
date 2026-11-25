// Adapter from a carousel slide to the generic inspector model (EP-26.14). Pure: no DOM, no React.
// Layer ids: a part name ("titulo"), or "el:<id>" for an extra element.
import type { InspectorGroup, InspectorNode } from "../../shared/inspector/types.ts";
import { bodyOrder, isHidden } from "./chrome.ts";
import { ELEMENT_INFO, isLocked } from "./layers.ts";
import type { BodyPart, CarouselData, Slide, SlidePart } from "./types.ts";

export const PART_INFO: Readonly<Record<SlidePart, { nome: string; icon: string; selector: string }>> = Object.freeze({
  topo: { nome: "Topo", icon: "fa-solid fa-arrows-up-to-line", selector: ".s-top" },
  icone: { nome: "Ícone", icon: "fa-solid fa-icons", selector: ".s-icone" },
  titulo: { nome: "Título", icon: "fa-solid fa-heading", selector: ".s-titulo" },
  linha: { nome: "Linha de destaque", icon: "fa-solid fa-minus", selector: ".s-linha" },
  blocos: { nome: "Blocos", icon: "fa-solid fa-table-cells-large", selector: ".s-blocos" },
  texto: { nome: "Texto", icon: "fa-solid fa-align-left", selector: ".s-texto" },
  chips: { nome: "Etiquetas", icon: "fa-solid fa-tags", selector: ".s-chips" },
  rodape: { nome: "Rodapé", icon: "fa-solid fa-arrows-down-to-line", selector: ".s-base" },
});

export const EL_PREFIX = "el:";

/** Parts with nothing to draw on this slide are listed dimmed, so the order still makes sense. */
function isEmpty(slide: Slide, part: SlidePart): boolean {
  if (part === "icone") return !slide.icone;
  if (part === "blocos") return !slide.blocos.length;
  if (part === "chips") return !slide.chips.length;
  return false;
}

function partNode(slide: Slide, part: SlidePart, movable: boolean): InspectorNode {
  return {
    id: part,
    label: PART_INFO[part].nome,
    icon: PART_INFO[part].icon,
    hidden: isHidden(slide, part),
    locked: isLocked(slide, part),
    movable,
    badge: isEmpty(slide, part) ? "(vazio)" : undefined,
  };
}

/** "Slide" group (top, body parts in drawing order, footer) and, when there are any, the "Elementos" group. */
export function slideGroups(data: CarouselData, index: number): InspectorGroup[] {
  const slide = data.slides[index];
  if (!slide) return [];
  const slideNodes = [
    partNode(slide, "topo", false),
    ...bodyOrder(slide).map((p: BodyPart) => partNode(slide, p, true)),
    partNode(slide, "rodape", false),
  ];
  const groups: InspectorGroup[] = [{ id: "slide", title: "Slide", nodes: slideNodes }];
  if (slide.elementos?.length) {
    groups.push({
      id: "elementos",
      title: "Elementos",
      nodes: slide.elementos.map((el) => ({
        id: `${EL_PREFIX}${el.id}`,
        label: ELEMENT_INFO[el.tipo].nome,
        icon: ELEMENT_INFO[el.tipo].icon,
        hidden: !!el.hidden,
        locked: !!el.locked,
        movable: true,
        removable: true,
      })),
    });
  }
  return groups;
}

/** CSS selector that finds a layer on the painted slide, for the point-out flash. */
export function layerSelector(id: string): string {
  return id.startsWith(EL_PREFIX)
    ? `[data-el="${id.slice(EL_PREFIX.length)}"]`
    : (PART_INFO[id as SlidePart]?.selector ?? "");
}
