// Horizontal track of scaled slides. Each card paints its slide with the same `paintSlide` the PNG export uses; the
// text fields are contenteditable and report edits through delegated events. A card is not repainted while the
// person types in it, so the caret stays where it is.
import { type MutableRefObject, memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isLocked } from "../../features/carousel/layers.ts";
import { paintSlide, slideHeight, slideWidth } from "../../features/carousel/render.ts";
import { layerSelector } from "../../features/carousel/slide-tree.ts";
import type { CarouselData, CarouselMeta, Slide, SlidePart } from "../../features/carousel/types.ts";
import { type DragPatch, LayerHandles, type LayerRect, layerAt } from "./LayerHandles.tsx";

export interface FieldTarget {
  index: number;
  path: string;
  el: HTMLElement;
}

interface TrackProps {
  data: CarouselData;
  index: number;
  typing: MutableRefObject<number>;
  assetUrl: (file: string) => string;
  onSelect: (i: number) => void;
  onRemove: (i: number) => void;
  onFieldInput: (target: FieldTarget) => void;
  onFieldFocus: (target: FieldTarget | null) => void;
  /** Review findings per slide index (EP-26.05), shown as a badge on the card. */
  issues?: Record<number, number>;
  /** Selected layer of the active slide ("" for none) and how a click or a drag on the slide changes it (EP-26.16). */
  selected: string;
  onSelectLayer: (id: string) => void;
  onStyle: (id: string, patch: DragPatch) => void;
}

function fieldOf(node: EventTarget | null): FieldTarget | null {
  const el = (node as HTMLElement | null)?.closest?.("[data-campo]") as HTMLElement | null;
  const card = el?.closest("[data-slide-index]") as HTMLElement | null;
  if (!el || !card) return null;
  return { index: Number(card.dataset.slideIndex), path: el.dataset.campo ?? "", el };
}

interface CardProps {
  slide: Slide;
  meta: CarouselMeta;
  data: CarouselData;
  i: number;
  count: number;
  active: boolean;
  scale: number;
  typing: MutableRefObject<number>;
  assetUrl: (file: string) => string;
  onSelect: (i: number) => void;
  onRemove: (i: number) => void;
  issues: number;
  selected: string;
  onSelectLayer: (id: string) => void;
  onStyle: (id: string, patch: DragPatch) => void;
}

const SlideCard = memo(function SlideCard({
  slide,
  meta,
  data,
  i,
  count,
  active,
  scale,
  typing,
  assetUrl,
  onSelect,
  onRemove,
  issues,
  selected,
  onSelectLayer,
  onStyle,
}: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const [rect, setRect] = useState<LayerRect | null>(null);
  // `data` is read for the theme and the footer; slide, meta, position and count are what change the drawing.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typing.current === i && el.contains(document.activeElement)) return;
    paintSlide(el, data, i, { editable: true, assetUrl });
  }, [slide, meta, i, count, assetUrl]);
  // Where the selected layer sits on the painted slide, for the frame and the handles.
  useLayoutEffect(() => {
    const selector = active && selected ? layerSelector(selected) : "";
    const el = selector ? ref.current?.querySelector<HTMLElement>(selector) : null;
    if (!el || !card.current) return setRect(null);
    const a = el.getBoundingClientRect();
    const b = card.current.getBoundingClientRect();
    setRect({ left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height });
  }, [slide, meta, active, selected, scale]);
  const layerLocked = selected.startsWith("el:")
    ? !!slide.elementos?.find((e) => e.id === selected.slice(3))?.locked
    : !!selected && isLocked(slide, selected as SlidePart);
  const height = slideHeight(data);
  return (
    <article
      ref={card}
      className={`carousel-card${active ? " is-active" : ""}`}
      data-slide-index={i}
      aria-label={`Slide ${i + 1}`}
      style={{ width: slideWidth(data) * scale, height: height * scale }}
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest("[data-layer-frame]")) return;
        if (!active) onSelect(i);
        onSelectLayer(layerAt(target));
      }}
    >
      <span className="carousel-card__num">{String(i + 1).padStart(2, "0")}</span>
      {issues > 0 && (
        <span className="carousel-card__issues" title={`${issues} aviso(s) do revisor`}>
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {issues}
        </span>
      )}
      {active && count > 1 && (
        <button
          type="button"
          className="carousel-card__x"
          title="Apagar slide"
          aria-label="Apagar slide"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(i);
          }}
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      )}
      <div className="carousel-card__scale" style={{ transform: `scale(${scale})` }}>
        <div ref={ref} />
      </div>
      {active && rect ? (
        <LayerHandles
          rect={rect}
          scale={scale}
          style={slide.estilos?.[selected] ?? {}}
          locked={layerLocked}
          onStyle={(patch) => onStyle(selected, patch)}
        />
      ) : null}
    </article>
  );
});

export function SlideTrack({
  data,
  index,
  typing,
  assetUrl,
  onSelect,
  onRemove,
  onFieldInput,
  onFieldFocus,
  issues = {},
  selected,
  onSelectLayer,
  onStyle,
}: TrackProps) {
  const stage = useRef<HTMLElement>(null);
  const [stageSize, setStageSize] = useState({ w: 1200, h: 800 });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(
      ([entry]) => entry && setStageSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = Math.max(
    0.18,
    Math.min(0.6, (stageSize.h - 90) / slideHeight(data), (stageSize.w * 0.8) / slideWidth(data)),
  );

  useEffect(() => {
    const card = stage.current?.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
    const box = stage.current;
    if (card && box)
      box.scrollTo({ left: card.offsetLeft - (box.clientWidth - card.offsetWidth) / 2, behavior: "smooth" });
  }, [index]);

  return (
    <section
      ref={stage}
      className="carousel-stage"
      aria-label="Slides do carrossel"
      onInput={(e) => {
        const t = fieldOf(e.target);
        if (t) onFieldInput(t);
      }}
      onFocus={(e) => onFieldFocus(fieldOf(e.target))}
      onBlur={(e) => {
        if (!fieldOf(e.relatedTarget) && !(e.relatedTarget as HTMLElement | null)?.closest?.(".carousel-fmt"))
          onFieldFocus(null);
      }}
      onPaste={(e) => {
        if (!fieldOf(e.target)) return;
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
    >
      <div className="carousel-track">
        {data.slides.map((slide, i) => (
          <SlideCard
            key={slide.id}
            slide={slide}
            meta={data.meta}
            data={data}
            i={i}
            count={data.slides.length}
            active={i === index}
            scale={scale}
            typing={typing}
            assetUrl={assetUrl}
            onSelect={onSelect}
            onRemove={onRemove}
            issues={issues[i] ?? 0}
            selected={i === index ? selected : ""}
            onSelectLayer={onSelectLayer}
            onStyle={onStyle}
          />
        ))}
      </div>
    </section>
  );
}
