// Action bar of the carousel editor: history, slide navigation and order, template and format, export.
import type { SaveState } from "../../features/canvas/autosave.ts";
import { DESTINATIONS, destinationOf, exportSize, TEMPLATES } from "../../features/carousel/templates.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { SaveStatus } from "./SaveStatus.tsx";

export interface ToolbarActions {
  undo(): void;
  redo(): void;
  go(delta: number): void;
  add(): void;
  duplicate(): void;
  move(delta: number): void;
  remove(): void;
  togglePanel(): void;
  openImport(): void;
  openBriefing(): void;
  openCovers(): void;
  openResults(): void;
  toggleReview(): void;
  toggleLayers(): void;
  setTemplate(id: string): void;
  /** Named destination (EP-26.11); it sets the format and the export resolution. */
  setDestination(id: string): void;
  setQuality(q: number): void;
  downloadSlide(): void;
  downloadZip(): void;
  downloadJson(): void;
  openFeed(): void;
}

interface Props {
  data: CarouselData;
  index: number;
  canUndo: boolean;
  canRedo: boolean;
  quality: number;
  busy: string;
  panelOpen: boolean;
  layersOpen: boolean;
  saveState: SaveState;
  saveError: string;
  /** Findings of the automatic review (EP-26.05). */
  reviewCount: number;
  actions: ToolbarActions;
}

function Btn({
  icon,
  label,
  onClick,
  disabled,
  text,
  primary,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  text?: string;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      className={`carousel-btn${primary ? " carousel-btn--primary" : ""}`}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <i className={icon} aria-hidden="true" />
      {text ? <span>{text}</span> : null}
    </button>
  );
}

export function Toolbar({
  data,
  index,
  canUndo,
  canRedo,
  quality,
  busy,
  panelOpen,
  layersOpen,
  saveState,
  saveError,
  reviewCount,
  actions: a,
}: Props) {
  const n = data.slides.length;
  const working = !!busy;
  return (
    <div className="carousel-bar" role="toolbar" aria-label="Ações do carrossel">
      <div className="carousel-bar__group">
        <Btn
          icon="fa-solid fa-file-import"
          label="Importar roteiro (JSON ou texto)"
          text="Importar roteiro"
          onClick={a.openImport}
        />
        <Btn
          icon="fa-solid fa-compass"
          label="Briefing: funil, ângulo e estrutura"
          text="Briefing"
          onClick={a.openBriefing}
        />
        <Btn icon="fa-solid fa-shuffle" label="Ganchos: variações da capa" text="Ganchos" onClick={a.openCovers} />
        <Btn
          icon="fa-solid fa-chart-column"
          label="Resultados das publicações"
          text="Resultados"
          onClick={a.openResults}
        />
        <Btn
          icon={reviewCount ? "fa-solid fa-triangle-exclamation" : "fa-solid fa-circle-check"}
          label="Revisão automática do carrossel"
          text={`Revisão (${reviewCount})`}
          onClick={a.toggleReview}
        />
        <Btn icon="fa-solid fa-rotate-left" label="Desfazer (Ctrl+Z)" onClick={a.undo} disabled={!canUndo} />
        <Btn icon="fa-solid fa-rotate-right" label="Refazer (Ctrl+Shift+Z)" onClick={a.redo} disabled={!canRedo} />
      </div>
      <div className="carousel-bar__group">
        <Btn icon="fa-solid fa-chevron-left" label="Slide anterior" onClick={() => a.go(-1)} disabled={index === 0} />
        <span className="carousel-bar__label">
          Slide {index + 1} de {n}
        </span>
        <Btn
          icon="fa-solid fa-chevron-right"
          label="Próximo slide"
          onClick={() => a.go(1)}
          disabled={index === n - 1}
        />
        <Btn icon="fa-solid fa-plus" label="Adicionar slide depois deste" onClick={a.add} disabled={n >= 30} />
        <Btn icon="fa-regular fa-copy" label="Duplicar slide" onClick={a.duplicate} disabled={n >= 30} />
        <Btn
          icon="fa-solid fa-arrow-left"
          label="Mover para a esquerda"
          onClick={() => a.move(-1)}
          disabled={index === 0}
        />
        <Btn
          icon="fa-solid fa-arrow-right"
          label="Mover para a direita"
          onClick={() => a.move(1)}
          disabled={index === n - 1}
        />
        <Btn icon="fa-regular fa-trash-can" label="Apagar slide" onClick={a.remove} disabled={n < 2} />
      </div>
      <div className="carousel-bar__group">
        <button
          type="button"
          className={`carousel-btn${panelOpen ? " is-on" : ""}`}
          aria-pressed={panelOpen}
          onClick={a.togglePanel}
          title="Marca e slide"
        >
          <i className="fa-solid fa-sliders" aria-hidden="true" /> <span>Editar</span>
        </button>
        <button
          type="button"
          className={`carousel-btn${layersOpen ? " is-on" : ""}`}
          aria-pressed={layersOpen}
          onClick={a.toggleLayers}
          title="Camadas, propriedades e elementos do slide"
          aria-label="Camadas do slide"
        >
          <i className="fa-solid fa-layer-group" aria-hidden="true" /> <span>Camadas</span>
        </button>
        <select
          className="carousel-select"
          aria-label="Modelo"
          value={data.meta.template}
          onChange={(e) => a.setTemplate(e.target.value)}
        >
          {TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              Modelo: {t.nome}
            </option>
          ))}
        </select>
        <select
          className="carousel-select"
          aria-label="Formato"
          value={destinationOf(data.meta).id}
          onChange={(e) => a.setDestination(e.target.value)}
        >
          {DESTINATIONS.map((d) => {
            const size = exportSize({ formato: d.formato, destino: d.id }, 1);
            return (
              <option key={d.id} value={d.id}>
                {d.nome} · {d.formato} · {size.w}×{size.h}
              </option>
            );
          })}
        </select>
        <select
          className="carousel-select"
          aria-label="Qualidade do PNG"
          value={quality}
          onChange={(e) => a.setQuality(Number(e.target.value))}
        >
          {[2, 1].map((q) => {
            const size = exportSize(data.meta, q);
            return (
              <option key={q} value={q}>
                {size.w}×{size.h} · {q === 2 ? "máxima" : "padrão"}
              </option>
            );
          })}
        </select>
      </div>
      <div className="carousel-bar__group">
        <Btn
          icon="fa-solid fa-image"
          label="Baixar este slide em PNG"
          text="Baixar slide"
          onClick={a.downloadSlide}
          disabled={working}
        />
        <Btn
          icon="fa-solid fa-file-zipper"
          label="Baixar todos os slides e o roteiro (.zip)"
          text="Baixar todos"
          onClick={a.downloadZip}
          disabled={working}
        />
        <Btn icon="fa-solid fa-file-code" label="Baixar o roteiro em JSON" text="JSON" onClick={a.downloadJson} />
        <Btn
          icon="fa-solid fa-mobile-screen"
          label="Prévia no feed"
          text="Prévia no feed"
          onClick={a.openFeed}
          disabled={working}
          primary
        />
        {busy ? (
          <output className="carousel-bar__busy">
            <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> {busy}
          </output>
        ) : null}
        <SaveStatus state={saveState} detail={saveError} />
      </div>
    </div>
  );
}
