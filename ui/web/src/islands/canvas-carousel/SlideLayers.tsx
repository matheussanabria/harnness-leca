// "Slide" section of the carousel dock (EP-26.14, EP-26.15): the layer list of the current slide, the properties of the
// selected layer and the slide fields. It adapts the slide to the shared LayerTree and turns its callbacks into pure
// commands on the document.
import { useState } from "react";
import { toggleHidden } from "../../features/carousel/chrome.ts";
import { updateSlide } from "../../features/carousel/commands.ts";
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
import type { BodyPart, CarouselData, Slide, SlidePart } from "../../features/carousel/types.ts";
import { LayerTree } from "../../shared/inspector/LayerTree.tsx";
import type { InspectorCallbacks } from "../../shared/inspector/types.ts";
import { PropertiesTab } from "./PropertiesTab.tsx";
import { SlideFields } from "./SlideFields.tsx";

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
  slide: Slide;
  repaint: (next: CarouselData, options?: { coalesce?: string }) => void;
  onImage: (file: File) => void;
  onOpenElements: () => void;
}

export function SlideLayers({ data, index, slide, repaint, onImage, onOpenElements }: Props) {
  const [selected, setSelected] = useState("");
  const isEl = (id: string) => id.startsWith(EL_PREFIX);
  const elId = (id: string) => id.slice(EL_PREFIX.length);

  const callbacks: InspectorCallbacks = {
    onSelect: setSelected,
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
      setSelected("");
    },
  };

  return (
    <>
      <LayerTree groups={slideGroups(data, index)} selectedId={selected} callbacks={callbacks} />
      <p className="inspector-hint">
        Clique no nome para achar a camada no slide; o cadeado impede mover, esconder e editar.
      </p>
      <h4 className="dock-sub">Propriedades</h4>
      <PropertiesTab data={data} index={index} selected={selected} repaint={repaint} onOpenElements={onOpenElements} />
      <SlideFields
        slide={slide}
        onImage={onImage}
        onSlide={(patch) =>
          repaint(updateSlide(data, index, patch), { coalesce: `slide:${index}:${Object.keys(patch).join()}` })
        }
      />
    </>
  );
}
