// Properties of the selected layer (EP-26.14, in the "Slide" section of the dock since EP-26.15): edits the layer picked in the
// layer list (alignment and size, icon, layout, chips, element text) and sends everything through repaint.
import type { ChangeEvent, ReactNode } from "react";
import { align, resize, updateSlide } from "../../features/carousel/commands.ts";
import { ELEMENT_INFO, isLocked, removeElement, updateElement } from "../../features/carousel/layers.ts";
import { iconClass } from "../../features/carousel/normalize.ts";
import type { BlockLayout, CarouselData, Slide, SlidePart } from "../../features/carousel/types.ts";

interface Props {
  data: CarouselData;
  index: number;
  /** "" | a part name | "el:<elementId>" */
  selected: string;
  repaint: (next: CarouselData) => void;
  onOpenElements: () => void;
}

const PART_NAMES: Record<string, string> = Object.fromEntries(
  "topo=Topo;icone=Ícone;titulo=Título;linha=Linha de destaque;blocos=Blocos;texto=Texto;chips=Etiquetas;rodape=Rodapé"
    .split(";")
    .map((p) => p.split("=")),
);
const ALIGNS = [
  ["left", "Esquerda", "fa-align-left"],
  ["center", "Centro", "fa-align-center"],
  ["right", "Direita", "fa-align-right"],
] as const;
const LAYOUTS: [BlockLayout, string][] = [
  ["lista", "Lista"],
  ["riscados", "Riscados"],
  ["colunas", "Colunas"],
  ["linha", "Linha"],
];
const splitChips = (v: string): string[] =>
  v
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 12);
const FIELD_ID = "properties-field";
const BARE = { border: 0, padding: 0, margin: 0, minWidth: 0 } as const;
type TextKey = "texto" | "codigo";
const TEXT_FIELDS: Record<string, { label: string; key: TextKey; area?: boolean }> = {
  cta: { label: "Texto do botão", key: "texto" },
  arroba: { label: "@ (vazio usa o do carrossel)", key: "texto" },
  texto: { label: "Texto", key: "texto", area: true },
  codigo: { label: "Código", key: "codigo", area: true },
};

interface BtnProps {
  icon: string;
  label?: string;
  text?: string;
  pressed?: boolean;
  onClick: () => void;
}
function Btn({ icon, label, text, pressed, onClick }: BtnProps) {
  return (
    <button type="button" className="carousel-btn" aria-label={label} aria-pressed={pressed} onClick={onClick}>
      <i className={`fa-solid ${icon}`} aria-hidden="true" />
      {text ? ` ${text}` : null}
    </button>
  );
}

export function PropertiesTab({ data, index, selected, repaint, onOpenElements }: Props) {
  const slide = data.slides[index] as Slide | undefined;
  const hint = (text: string) => <p className="inspector-hint">{text}</p>;
  if (!slide || !selected) return hint("Escolha uma camada na lista acima para editar as propriedades dela.");
  const elId = selected.startsWith("el:") ? selected.slice(3) : "";
  const element = elId ? slide.elementos?.find((e) => e.id === elId) : undefined;
  if (elId && !element) return hint("Elemento não encontrado.");

  const part = selected as SlidePart;
  const locked = element ? !!element.locked : isLocked(slide, part);
  const name = element ? ELEMENT_INFO[element.tipo].nome : PART_NAMES[part];
  const patch = (p: Partial<Slide>) => repaint(updateSlide(data, index, p));
  const field = (label: string, children: ReactNode) => (
    <label className="inspector-field" htmlFor={FIELD_ID}>
      {label}
      {children}
    </label>
  );

  const textFormat = (f: "titulo" | "texto") => (
    <>
      <div className="inspector-field">
        <span>Alinhamento</span>
        <div className="inspector-row">
          {ALIGNS.map(([value, label, icon]) => (
            <Btn
              key={value}
              icon={icon}
              label={label}
              pressed={slide.alinhamento[f] === value}
              onClick={() => repaint(align(data, index, f, value))}
            />
          ))}
        </div>
      </div>
      <div className="inspector-field">
        <span>Tamanho</span>
        <div className="inspector-row">
          <Btn icon="fa-minus" label="Diminuir tamanho" onClick={() => repaint(resize(data, index, f, false))} />
          <span>{`${slide.tamanho[f].toFixed(1).replace(".", ",")}x`}</span>
          <Btn icon="fa-plus" label="Aumentar tamanho" onClick={() => repaint(resize(data, index, f, true))} />
        </div>
      </div>
    </>
  );

  const elementFields = () => {
    const cfg = element && TEXT_FIELDS[element.tipo];
    if (!element || !cfg) return hint("Este elemento não tem propriedades; ele acompanha o slide.");
    const props = {
      value: element.conteudo[cfg.key] ?? "",
      onChange: (e: ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
        repaint(updateElement(data, index, elId, { [cfg.key]: e.target.value })),
    };
    const mono = cfg.key === "codigo" ? { fontFamily: "monospace" } : undefined;
    return field(
      cfg.label,
      cfg.area ? (
        <textarea id={FIELD_ID} rows={4} style={mono} {...props} />
      ) : (
        <input id={FIELD_ID} type="text" {...props} />
      ),
    );
  };

  const partFields = () => {
    switch (part) {
      case "titulo":
      case "texto":
        return textFormat(part);
      case "icone":
        return field(
          "Ícone (Font Awesome)",
          <input
            id={FIELD_ID}
            type="text"
            placeholder="fa-code"
            value={slide.icone}
            onChange={(e) => patch({ icone: iconClass(e.target.value) })}
          />,
        );
      case "linha":
        return hint("A linha de destaque não tem propriedades.");
      case "blocos":
        return slide.blocos.length === 0
          ? hint("Este slide não tem blocos.")
          : field(
              "Layout dos blocos",
              <select
                id={FIELD_ID}
                value={slide.layout}
                onChange={(e) => patch({ layout: e.target.value as BlockLayout })}
              >
                {LAYOUTS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>,
            );
      case "chips":
        return field(
          "Etiquetas (separadas por vírgula)",
          <input
            id={FIELD_ID}
            key={`${index}:${slide.chips.join()}`}
            type="text"
            defaultValue={slide.chips.join(", ")}
            onBlur={(e) => patch({ chips: splitChips(e.target.value) })}
          />,
        );
      default:
        return (
          <>
            {hint("Posições e elementos fixos (marca, @, data, paginação, progresso) ficam na aba Carrossel.")}
            <Btn icon="fa-sliders" text="Abrir Elementos" onClick={onOpenElements} />
          </>
        );
    }
  };

  return (
    <div>
      <strong>{name}</strong>
      {locked ? <p className="carousel-panel__hint">Camada travada: destrave para editar.</p> : null}
      <fieldset disabled={locked} style={BARE}>
        {element ? elementFields() : partFields()}
        {element ? (
          <Btn icon="fa-trash" text="Remover elemento" onClick={() => repaint(removeElement(data, index, elId))} />
        ) : null}
      </fieldset>
    </div>
  );
}
