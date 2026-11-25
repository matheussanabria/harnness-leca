// "Elementos do slide" section of the side panel (EP-26.10): which element sits in each top and bottom slot, the
// progress style, the page format and the swipe texts for the whole carousel. Per-slide parts live in LayersSection.
import { chromeOf, DEFAULT_CHROME, SLOTS, setChrome } from "../../features/carousel/chrome.ts";
import type { CarouselData, ChromeSlot, SlideChrome } from "../../features/carousel/types.ts";

const SLOT_NAMES: Record<ChromeSlot, string> = {
  marca: "Nome da marca",
  handle: "@perfil",
  data: "Data",
  tag: "Etiqueta do slide",
  pagina: "Paginação",
  progresso: "Progresso",
  deslize: "Indicação de deslizar",
  vazio: "Nada",
};
const POSITIONS = ["Esquerda", "Centro", "Direita"];
const AUTO_TOP: [ChromeSlot, ChromeSlot, ChromeSlot] = ["marca", "handle", "data"];

interface Props {
  data: CarouselData;
  repaint: (next: CarouselData) => void;
}

export function ElementsSection({ data, repaint }: Props) {
  const c = chromeOf(data);
  const save = (patch: Partial<SlideChrome>) => repaint(setChrome(data, { ...c, ...patch }));
  const slots = (row: "topo" | "rodape") => {
    const current = row === "topo" ? (c.topo === "auto" ? AUTO_TOP : c.topo) : c.rodape;
    return POSITIONS.map((pos, k) => (
      <label key={pos}>
        {pos}{" "}
        <select
          value={current[k]}
          onChange={(e) => {
            const next = [...current] as [ChromeSlot, ChromeSlot, ChromeSlot];
            next[k] = e.target.value as ChromeSlot;
            save(row === "topo" ? { topo: next } : { rodape: next });
          }}
        >
          {SLOTS.map((s) => (
            <option key={s} value={s}>
              {SLOT_NAMES[s]}
            </option>
          ))}
        </select>
      </label>
    ));
  };

  return (
    <fieldset>
      <legend>Elementos do slide (todos os slides)</legend>
      <p className="carousel-panel__hint">
        Topo{c.topo === "auto" ? ": automático, a etiqueta ocupa a direita quando o slide tem uma" : ""}
      </p>
      <div className="carousel-panel__row">{slots("topo")}</div>
      {c.topo === "auto" ? null : (
        <button type="button" className="carousel-btn" onClick={() => save({ topo: "auto" })}>
          <i className="fa-solid fa-rotate-left" aria-hidden="true" /> Topo automático
        </button>
      )}
      <p className="carousel-panel__hint">Rodapé</p>
      <div className="carousel-panel__row">{slots("rodape")}</div>
      <div className="carousel-panel__row">
        <label>
          Progresso{" "}
          <select value={c.progresso} onChange={(e) => save({ progresso: e.target.value as SlideChrome["progresso"] })}>
            <option value="pontos">Pontos</option>
            <option value="barra">Barra que se completa</option>
            <option value="segmentos">Segmentos</option>
          </select>
        </label>
        <label>
          Paginação{" "}
          <select value={c.pagina} onChange={(e) => save({ pagina: e.target.value as SlideChrome["pagina"] })}>
            <option value="fracao">01/07</option>
            <option value="simples">1/7</option>
          </select>
        </label>
      </div>
      <div className="carousel-panel__row">
        <label>
          Deslizar{" "}
          <input value={c.deslizeTexto} maxLength={24} onChange={(e) => save({ deslizeTexto: e.target.value })} />
        </label>
        <label>
          Último slide{" "}
          <input value={c.finalTexto} maxLength={24} onChange={(e) => save({ finalTexto: e.target.value })} />
        </label>
      </div>
      <button type="button" className="carousel-btn" onClick={() => repaint(setChrome(data, { ...DEFAULT_CHROME }))}>
        <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true" /> Voltar ao padrão
      </button>
    </fieldset>
  );
}
