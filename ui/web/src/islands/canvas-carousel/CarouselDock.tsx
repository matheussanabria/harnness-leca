// The carousel side dock (EP-26.15, EP-26.16): one fixed, resizable and collapsible column with tabs like the Atelier
// inspector: Ambos (layers over properties), Camadas, Propriedades and Carrossel (elements, brand and review).
// Width, collapsed state, tab and open sections are remembered per browser.
import type { ReactNode } from "react";
import { setMeta } from "../../features/carousel/commands.ts";
import { addElement, ELEMENT_INFO, ELEMENT_TYPES, MAX_ELEMENTS } from "../../features/carousel/layers.ts";
import type { Finding } from "../../features/carousel/review.ts";
import type { CarouselData, Slide } from "../../features/carousel/types.ts";
import { DockSection } from "../../shared/dock/DockSection.tsx";
import { toggleSection } from "../../shared/dock/dock-state.ts";
import { type DockTab, type RailItem, SideDock } from "../../shared/dock/SideDock.tsx";
import { BrandFields } from "./BrandFields.tsx";
import { BrandsSection } from "./BrandsSection.tsx";
import { ElementsSection } from "./ElementsSection.tsx";
import { ProfileSection } from "./ProfileSection.tsx";
import { PropsPanel } from "./PropsPanel.tsx";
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
  selected: string;
  onSelect: (id: string) => void;
  repaint: Repaint;
  business: ReturnType<typeof useBusinessProfile>;
  findings: Finding[];
  onSelectSlide: (slide: number) => void;
  onAskChat: () => void;
  onNotice: (text: string) => void;
  onImage: (file: File) => void;
}

const TABS: DockTab[] = [
  { id: "ambos", label: "Ambos", icon: "fa-solid fa-table-columns" },
  { id: "camadas", label: "Camadas", icon: "fa-solid fa-layer-group" },
  { id: "propriedades", label: "Propriedades", icon: "fa-solid fa-sliders" },
  { id: "carrossel", label: "Carrossel", icon: "fa-solid fa-images" },
];

export function CarouselDock(p: Props) {
  const { state, change, showTab } = p.dock;
  const warn = p.findings.length;
  const open = (id: string) => state.open.includes(id);
  const toggle = (id: string) => change(toggleSection(state, id));
  const rail: RailItem[] = [
    { id: "camadas", icon: "fa-solid fa-layer-group", label: "Camadas" },
    { id: "propriedades", icon: "fa-solid fa-sliders", label: "Propriedades" },
    { id: "carrossel", icon: "fa-solid fa-images", label: "Carrossel e revisão", badge: warn },
  ];
  const slideCount = p.slide.elementos?.length ?? 0;
  const sec = (id: string, title: string, icon: string, body: ReactNode, count?: number, isWarn?: boolean) => (
    <DockSection id={id} title={title} icon={icon} open={open(id)} onToggle={toggle} count={count} warn={isWarn}>
      {body}
    </DockSection>
  );
  const layers = (
    <SlideLayers data={p.data} index={p.index} selected={p.selected} onSelect={p.onSelect} repaint={p.repaint} />
  );
  const properties = (
    <PropsPanel
      data={p.data}
      index={p.index}
      slide={p.slide}
      selected={p.selected}
      repaint={p.repaint}
      onImage={p.onImage}
      onOpenElements={() => p.dock.reveal("elementos")}
    />
  );
  const tab = state.tab;

  return (
    <SideDock
      title="Editor"
      state={state}
      onChange={change}
      rail={rail}
      tabs={TABS}
      onTab={(id) => change({ ...state, tab: id })}
      onReveal={showTab}
    >
      {tab === "ambos" ? (
        <>
          <div className="dock-split">{layers}</div>
          <div className="dock-pad">{properties}</div>
        </>
      ) : null}
      {tab === "camadas" ? <div className="dock-pad">{layers}</div> : null}
      {tab === "propriedades" ? <div className="dock-pad">{properties}</div> : null}
      {tab === "carrossel" ? (
        <>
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
            slideCount || undefined,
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
        </>
      ) : null}
    </SideDock>
  );
}
