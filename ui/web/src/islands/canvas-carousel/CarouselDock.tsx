// The carousel side dock (EP-26.15): one fixed, resizable and collapsible column that groups what used to be the
// "Editar" panel, the layer inspector and the review panel as sections: Slide, Elementos, Marca e perfil, Revisão.
// Width, collapsed state and open sections are remembered per browser.
import type { ReactNode } from "react";
import { setMeta } from "../../features/carousel/commands.ts";
import { addElement, ELEMENT_INFO, ELEMENT_TYPES, MAX_ELEMENTS } from "../../features/carousel/layers.ts";
import type { Finding } from "../../features/carousel/review.ts";
import type { CarouselData, Slide } from "../../features/carousel/types.ts";
import { DockSection } from "../../shared/dock/DockSection.tsx";
import { toggleSection } from "../../shared/dock/dock-state.ts";
import { type RailItem, SideDock } from "../../shared/dock/SideDock.tsx";
import { BrandFields } from "./BrandFields.tsx";
import { BrandsSection } from "./BrandsSection.tsx";
import { ElementsSection } from "./ElementsSection.tsx";
import { ProfileSection } from "./ProfileSection.tsx";
import { ReviewPanel } from "./ReviewPanel.tsx";
import { SlideLayers } from "./SlideLayers.tsx";
import type { useBusinessProfile } from "./useBusinessProfile.ts";
import type { DockControl } from "./useDockState.ts";

type Repaint = (next: CarouselData, options?: { coalesce?: string }) => void;

interface Props {
  dock: DockControl;
  data: CarouselData;
  index: number;
  slide: Slide;
  repaint: Repaint;
  business: ReturnType<typeof useBusinessProfile>;
  findings: Finding[];
  onSelectSlide: (slide: number) => void;
  onAskChat: () => void;
  onNotice: (text: string) => void;
  onImage: (file: File) => void;
}

export function CarouselDock(p: Props) {
  const { state, change, reveal } = p.dock;
  const warn = p.findings.length;
  const open = (id: string) => state.open.includes(id);
  const toggle = (id: string) => change(toggleSection(state, id));
  const rail: RailItem[] = [
    { id: "slide", icon: "fa-solid fa-layer-group", label: `Slide ${p.index + 1}` },
    { id: "elementos", icon: "fa-solid fa-sliders", label: "Elementos do carrossel" },
    { id: "marca", icon: "fa-solid fa-palette", label: "Marca e perfil" },
    { id: "revisao", icon: "fa-solid fa-triangle-exclamation", label: "Revisão", badge: warn },
  ];
  const sec = (id: string, title: string, icon: string, body: ReactNode, count?: number, isWarn?: boolean) => (
    <DockSection id={id} title={title} icon={icon} open={open(id)} onToggle={toggle} count={count} warn={isWarn}>
      {body}
    </DockSection>
  );
  const slideCount = (p.slide.elementos?.length ?? 0) as number;

  return (
    <SideDock title="Editor" state={state} onChange={change} rail={rail} onReveal={reveal}>
      {sec(
        "slide",
        `Slide ${p.index + 1}`,
        "fa-solid fa-layer-group",
        <SlideLayers
          data={p.data}
          index={p.index}
          slide={p.slide}
          repaint={p.repaint}
          onImage={p.onImage}
          onOpenElements={() => reveal("elementos")}
        />,
        slideCount || undefined,
      )}
      {sec(
        "elementos",
        "Elementos do carrossel",
        "fa-solid fa-sliders",
        <>
          <fieldset>
            <legend>Adicionar ao slide {p.index + 1}</legend>
            <div className="inspector-elements">
              {ELEMENT_TYPES.map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  className="carousel-btn"
                  disabled={slideCount >= MAX_ELEMENTS}
                  onClick={() => p.repaint(addElement(p.data, p.index, tipo))}
                >
                  <i className={ELEMENT_INFO[tipo].icon} aria-hidden="true" /> {ELEMENT_INFO[tipo].nome}
                </button>
              ))}
            </div>
          </fieldset>
          <ElementsSection data={p.data} repaint={p.repaint} />
        </>,
      )}
      {sec(
        "marca",
        "Marca e perfil",
        "fa-solid fa-palette",
        <>
          <ProfileSection state={p.business} onNotice={p.onNotice} data={p.data} repaint={p.repaint} />
          <BrandsSection state={p.business} data={p.data} repaint={p.repaint} onNotice={p.onNotice} />
          <BrandFields
            meta={p.data.meta}
            onMeta={(patch) => p.repaint(setMeta(p.data, patch), { coalesce: `meta:${Object.keys(patch).join()}` })}
          />
        </>,
      )}
      {sec(
        "revisao",
        "Revisão",
        "fa-solid fa-triangle-exclamation",
        <ReviewPanel findings={p.findings} onSelect={p.onSelectSlide} onAskChat={p.onAskChat} />,
        warn,
        warn > 0,
      )}
    </SideDock>
  );
}
