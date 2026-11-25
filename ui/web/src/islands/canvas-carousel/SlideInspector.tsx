// Slide inspector of the carousel (EP-26.14), Atelier style: Camadas | Propriedades | Carrossel. It adapts the slide to
// the shared InspectorShell and LayerTree and turns their callbacks into pure commands on the document.
import { useState } from "react";
import { toggleHidden } from "../../features/carousel/chrome.ts";
import {
  addElement,
  ELEMENT_INFO,
  ELEMENT_TYPES,
  MAX_ELEMENTS,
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
import { InspectorShell } from "../../shared/inspector/InspectorShell.tsx";
import { LayerTree } from "../../shared/inspector/LayerTree.tsx";
import type { InspectorCallbacks, InspectorTab } from "../../shared/inspector/types.ts";
import { ElementsSection } from "./ElementsSection.tsx";
import { PropertiesTab } from "./PropertiesTab.tsx";

const TABS: InspectorTab[] = [
  { id: "camadas", label: "Camadas", icon: "fa-solid fa-layer-group" },
  { id: "propriedades", label: "Propriedades", icon: "fa-solid fa-sliders" },
  { id: "carrossel", label: "Carrossel", icon: "fa-solid fa-images" },
];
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
  repaint: (next: CarouselData) => void;
  onClose: () => void;
}

export function SlideInspector({ data, index, repaint, onClose }: Props) {
  const [tab, setTab] = useState("camadas");
  const [selected, setSelected] = useState("");
  const slide = data.slides[index];
  if (!slide) return null;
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
    <InspectorShell title={`Inspetor (slide ${index + 1})`} tabs={TABS} active={tab} onTab={setTab} onClose={onClose}>
      {tab === "camadas" ? (
        <>
          <LayerTree groups={slideGroups(data, index)} selectedId={selected} callbacks={callbacks} />
          <p className="inspector-hint">
            Clique no nome para achar a camada no slide; o cadeado impede mover, esconder e editar.
          </p>
        </>
      ) : null}
      {tab === "propriedades" ? (
        <PropertiesTab
          data={data}
          index={index}
          selected={selected}
          repaint={repaint}
          onOpenCarouselTab={() => setTab("carrossel")}
        />
      ) : null}
      {tab === "carrossel" ? (
        <>
          <fieldset>
            <legend>Adicionar ao slide {index + 1}</legend>
            <div className="inspector-elements">
              {ELEMENT_TYPES.map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  className="carousel-btn"
                  disabled={(slide.elementos?.length ?? 0) >= MAX_ELEMENTS}
                  onClick={() => {
                    repaint(addElement(data, index, tipo));
                    setTab("camadas");
                  }}
                >
                  <i className={ELEMENT_INFO[tipo].icon} aria-hidden="true" /> {ELEMENT_INFO[tipo].nome}
                </button>
              ))}
            </div>
          </fieldset>
          <ElementsSection data={data} repaint={repaint} />
        </>
      ) : null}
    </InspectorShell>
  );
}
