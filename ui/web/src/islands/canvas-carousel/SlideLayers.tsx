// Layer list of the carousel dock (EP-26.14, EP-26.15): the layers of the current slide with eye, lock, arrows, drag
// and remove. It adapts the slide to the shared LayerTree and turns its callbacks into pure commands on the document.
import { toggleHidden } from "../../features/carousel/chrome.ts";
import {
  moveBody,
  moveElement,
  removeElement,
  reorderBody,
  toggleElementHidden,
  toggleElementLocked,
  toggleLocked,
} from "../../features/carousel/layers.ts";
import { EL_PREFIX, layerSelector, slideGroups } from "../../features/carousel/slide-tree.ts";
import type { BodyPart, CarouselData, SlidePart } from "../../features/carousel/types.ts";
import { LayerTree } from "../../shared/inspector/LayerTree.tsx";
import type { InspectorCallbacks } from "../../shared/inspector/types.ts";

const FLASH_MS = 1200;

/** Outlines a layer on the painted slide for a moment, and focuses it when it is a text field. */
function pointOut(index: number, id: string): void {
  const selector = layerSelector(id);
  const el = selector ? document.querySelector<HTMLElement>(`[data-slide-index="${index}"] ${selector}`) : null;
  if (!el) return;
  el.classList.add("is-layer-flash");
  setTimeout(() => el.classList.remove("is-layer-flash"), FLASH_MS);
  if (el.isContentEditable) el.focus();
}

interface Props {
  data: CarouselData;
  index: number;
  selected: string;
  onSelect: (id: string) => void;
  repaint: (next: CarouselData) => void;
}

export function SlideLayers({ data, index, selected, onSelect, repaint }: Props) {
  const isEl = (id: string) => id.startsWith(EL_PREFIX);
  const elId = (id: string) => id.slice(EL_PREFIX.length);
  const callbacks: InspectorCallbacks = {
    onSelect,
    onPointOut: (id) => pointOut(index, id),
    onToggleHidden: (id) =>
      repaint(isEl(id) ? toggleElementHidden(data, index, elId(id)) : toggleHidden(data, index, id as SlidePart)),
    onToggleLocked: (id) =>
      repaint(isEl(id) ? toggleElementLocked(data, index, elId(id)) : toggleLocked(data, index, id as SlidePart)),
    onMove: (id, delta) =>
      repaint(isEl(id) ? moveElement(data, index, elId(id), delta) : moveBody(data, index, id as BodyPart, delta)),
    onDrop: (from, to) =>
      repaint(
        isEl(from)
          ? moveElement(data, index, elId(from), elId(to))
          : reorderBody(data, index, from as BodyPart, to as BodyPart),
      ),
    onRemove: (id) => {
      repaint(removeElement(data, index, elId(id)));
      onSelect("");
    },
  };
  return (
    <>
      <LayerTree groups={slideGroups(data, index)} selectedId={selected} callbacks={callbacks} />
      <p className="inspector-hint">
        Clique numa camada aqui ou no slide para selecionar; o cadeado impede mover, esconder e editar.
      </p>
    </>
  );
}
