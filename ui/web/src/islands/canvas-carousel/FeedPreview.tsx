// Feed-style preview: the exported slides (half resolution) in a swipeable post frame with the caption.
import { useEffect, useRef, useState } from "react";

interface Props {
  images: string[] | null;
  handle: string;
  caption: string;
  onClose: () => void;
}

export function FeedPreview({ images, handle, caption, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const start = useRef<number | null>(null);
  const n = images?.length ?? 0;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (images && !dialog.open) {
      setAt(0);
      dialog.showModal();
    }
    if (!images && dialog.open) dialog.close();
  }, [images]);

  const go = (i: number) => setAt(Math.max(0, Math.min(n - 1, i)));

  return (
    <dialog ref={ref} className="carousel-dialog carousel-feed" aria-label="Prévia no feed" onClose={onClose}>
      <div className="carousel-feed__head">
        <span className="carousel-feed__avatar">{(handle[0] ?? "C").toUpperCase()}</span>
        <b>{handle}</b>
        <button type="button" className="carousel-btn" aria-label="Fechar prévia" onClick={onClose}>
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
      <div
        className="carousel-feed__media"
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest("button")) start.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (start.current == null) return;
          const d = e.clientX - start.current;
          start.current = null;
          if (Math.abs(d) > 30) go(at + (d < 0 ? 1 : -1));
        }}
      >
        <div className="carousel-feed__strip" style={{ transform: `translateX(${-100 * at}%)` }}>
          {(images ?? []).map((src, i) => (
            <img key={src.slice(-32) + String(i)} src={src} alt={`Slide ${i + 1}`} draggable={false} />
          ))}
        </div>
        <span className="carousel-feed__count">
          {at + 1}/{n}
        </span>
        {at > 0 ? (
          <button
            type="button"
            className="carousel-feed__arrow is-left"
            aria-label="Slide anterior"
            onClick={() => go(at - 1)}
          >
            <i className="fa-solid fa-chevron-left" aria-hidden="true" />
          </button>
        ) : null}
        {at < n - 1 ? (
          <button
            type="button"
            className="carousel-feed__arrow is-right"
            aria-label="Próximo slide"
            onClick={() => go(at + 1)}
          >
            <i className="fa-solid fa-chevron-right" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="carousel-feed__dots">
        {Array.from({ length: n }, (_, k) => (
          <i key={String(k)} className={k === at ? "on" : ""} />
        ))}
      </div>
      <div className="carousel-feed__actions" aria-hidden="true">
        <i className="fa-regular fa-heart" /> <i className="fa-regular fa-comment" />{" "}
        <i className="fa-regular fa-paper-plane" />
        <i className="fa-regular fa-bookmark carousel-feed__save" />
      </div>
      <p className="carousel-feed__caption">
        <b>{handle}</b> {caption}
      </p>
    </dialog>
  );
}
