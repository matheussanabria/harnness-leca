// Review panel (EP-26.05): lists the findings of the automatic carousel review, grouped by slide.
import type { Finding } from "../../features/carousel/review.ts";

interface Props {
  findings: Finding[];
  onClose: () => void;
  /** Go to that slide. */
  onSelect: (slide: number) => void;
  /** Fill the chat with a review request. */
  onAskChat: () => void;
}

function groupBySlide(findings: Finding[]): [number, Finding[]][] {
  const groups = new Map<number, Finding[]>();
  for (const f of findings) groups.set(f.slide, [...(groups.get(f.slide) ?? []), f]);
  return [...groups.entries()].sort((a, b) => a[0] - b[0]);
}

export function ReviewPanel({ findings, onClose, onSelect, onAskChat }: Props) {
  const errors = findings.filter((f) => f.severity === "erro").length;
  const warnings = findings.length - errors;
  return (
    <aside className="carousel-panel carousel-review" aria-label="Revisão do carrossel">
      <div className="carousel-panel__head">
        <b>Revisão</b>
        <span className="carousel-panel__hint">
          {errors} erro(s), {warnings} aviso(s)
        </span>
        <button type="button" className="carousel-btn" aria-label="Fechar revisão" title="Fechar" onClick={onClose}>
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
      {findings.length === 0 ? (
        <p className="carousel-review__empty">
          <i className="fa-solid fa-circle-check" aria-hidden="true" /> Nenhum aviso. O revisor confere tamanho, CTA,
          números, urgência, emoji, fonte e contraste.
        </p>
      ) : (
        groupBySlide(findings).map(([slide, items]) => (
          <section key={slide} className="carousel-review__group">
            {slide < 0 ? (
              <h3 className="carousel-review__title">Carrossel</h3>
            ) : (
              <h3 className="carousel-review__title">
                <button type="button" className="carousel-btn" onClick={() => onSelect(slide)}>
                  Slide {slide + 1}
                </button>
              </h3>
            )}
            <ul className="carousel-review__list">
              {items.map((f) => (
                <li key={`${f.code}-${f.message}`} className={`carousel-review__item is-${f.severity}`}>
                  <i
                    className={`fa-solid ${f.severity === "erro" ? "fa-circle-xmark" : "fa-triangle-exclamation"}`}
                    aria-hidden="true"
                  />
                  <span className="carousel-review__sr">{f.severity}: </span>
                  <span>{f.message}</span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <div className="carousel-review__foot">
        <button type="button" className="carousel-btn" onClick={onAskChat}>
          <i className="fa-solid fa-comments" aria-hidden="true" /> Revisar com o perfil no chat
        </button>
        <p className="carousel-panel__hint">Preenche o chat com o pedido de revisão; você confere e envia.</p>
      </div>
    </aside>
  );
}
