// Horizontal track of scaled slides. Each card paints its slide with the same `paintSlide` the PNG export uses; the
// text fields are contenteditable and report edits through delegated events. A card is not repainted while the
// person types in it, so the caret stays where it is.
import { type MutableRefObject, memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { paintSlide, slideHeight } from "../../features/carousel/render.ts";
import { SLIDE_WIDTH } from "../../features/carousel/templates.ts";
import type { CarouselData, CarouselMeta, Slide } from "../../features/carousel/types.ts";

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
}: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  // `data` is read for the theme and the footer; slide, meta, position and count are what change the drawing.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typing.current === i && el.contains(document.activeElement)) return;
    paintSlide(el, data, i, { editable: true, assetUrl });
  }, [slide, meta, i, count, assetUrl]);
  const height = slideHeight(data);
  return (
    <article
      className={`carousel-card${active ? " is-active" : ""}`}
      data-slide-index={i}
      aria-label={`Slide ${i + 1}`}
      style={{ width: SLIDE_WIDTH * scale, height: height * scale }}
      onMouseDown={() => !active && onSelect(i)}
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
    Math.min(0.6, (stageSize.h - 90) / slideHeight(data), (stageSize.w * 0.8) / SLIDE_WIDTH),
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
          />
        ))}
      </div>
    </section>
  );
}
