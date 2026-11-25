// Look of the selected layer (EP-26.16), in blocks like the Atelier inspector: Posição, Dimensões, Layout, Tipografia,
// Aparência, Preenchimento and Contorno. Every field writes through setEstilo; an empty field is automatic.
import { align } from "../../features/carousel/commands.ts";
import { FONTS, resetEstilo, setEstilo } from "../../features/carousel/estilo.ts";
import { isLocked } from "../../features/carousel/layers.ts";
import { EL_PREFIX, PART_INFO } from "../../features/carousel/slide-tree.ts";
import type { CarouselData, EstiloCamada, SlidePart } from "../../features/carousel/types.ts";
import { Block, BoxField, ColorField, NumField, SelField } from "./LayerFields.tsx";

type Repaint = (next: CarouselData, options?: { coalesce?: string }) => void;
type Patch = { [K in keyof EstiloCamada]?: EstiloCamada[K] | undefined };

interface Props {
  data: CarouselData;
  index: number;
  /** Part name or "el:<id>". */
  id: string;
  repaint: Repaint;
}

const NO_TEXT = new Set(["linha", "loading"]);
const ALIGN_BOX = [
  ["left", "fa-solid fa-align-left", "Alinhar a caixa à esquerda"],
  ["center", "fa-solid fa-align-center", "Centralizar a caixa"],
  ["right", "fa-solid fa-align-right", "Alinhar a caixa à direita"],
] as const;
const TEXT_ALIGN = [
  ["left", "fa-solid fa-align-left", "Texto à esquerda"],
  ["center", "fa-solid fa-align-center", "Texto centralizado"],
  ["right", "fa-solid fa-align-right", "Texto à direita"],
  ["justify", "fa-solid fa-align-justify", "Texto justificado"],
] as const;
const WEIGHTS: [number, string][] = [
  [300, "Leve"],
  [400, "Regular"],
  [500, "Médio"],
  [600, "Semibold"],
  [700, "Negrito"],
  [800, "Extra"],
  [900, "Preto"],
];
const CASES: [NonNullable<EstiloCamada["caixaTexto"]>, string][] = [
  ["none", "Aa original"],
  ["uppercase", "AA maiúsculas"],
  ["lowercase", "aa minúsculas"],
  ["capitalize", "Aa Capitalizar"],
];
const DECOS: [NonNullable<EstiloCamada["deco"]>, string][] = [
  ["none", "Sem linha"],
  ["underline", "Sublinhado"],
  ["line-through", "Riscado"],
];

export function LayerStyle({ data, index, id, repaint }: Props) {
  const slide = data.slides[index];
  if (!slide) return null;
  const isEl = id.startsWith(EL_PREFIX);
  const el = isEl ? slide.elementos?.find((e) => e.id === id.slice(EL_PREFIX.length)) : undefined;
  const locked = isEl ? !!el?.locked : isLocked(slide, id as SlidePart);
  const name = isEl ? (el?.tipo ?? "Elemento") : PART_INFO[id as SlidePart]?.nome;
  const e: EstiloCamada = slide.estilos?.[id] ?? {};
  const put = (patch: Patch) =>
    repaint(setEstilo(data, index, id, patch), { coalesce: `estilo:${index}:${id}:${Object.keys(patch).join()}` });
  // Title and text keep their alignment where the format bar already writes it.
  const shared = id === "titulo" || id === "texto" ? id : null;
  const textAlign = shared ? slide.alinhamento[shared] : e.alinh;
  const text = !NO_TEXT.has(id) && el?.tipo !== "loading";

  return (
    <div className="lp" data-layer-name={name}>
      {locked ? (
        <p className="lp-locked">
          <i className="fa-solid fa-lock" aria-hidden="true" /> Camada travada: destrave para alterar.
        </p>
      ) : null}
      <Block title="Posição">
        <fieldset className="lp-seg">
          <legend className="lp-sr">Alinhamento da caixa</legend>
          {ALIGN_BOX.map(([v, icon, label]) => (
            <button
              key={v}
              type="button"
              className={`carousel-btn${e.caixa === v ? " is-on" : ""}`}
              aria-label={label}
              aria-pressed={e.caixa === v}
              disabled={locked}
              onClick={() => put({ caixa: e.caixa === v ? undefined : v })}
            >
              <i className={icon} aria-hidden="true" />
            </button>
          ))}
        </fieldset>
        <div className="lp-row">
          <NumField
            label="X"
            title="Deslocamento X"
            value={e.x}
            placeholder="0"
            disabled={locked}
            onChange={(v) => put({ x: v })}
          />
          <NumField
            label="Y"
            title="Deslocamento Y"
            value={e.y}
            placeholder="0"
            disabled={locked}
            onChange={(v) => put({ y: v })}
          />
        </div>
        <NumField
          label={<i className="fa-solid fa-rotate-right" aria-hidden="true" />}
          title="Rotação (graus)"
          value={e.rot}
          placeholder="0"
          disabled={locked}
          onChange={(v) => put({ rot: v })}
        />
      </Block>
      <Block title="Dimensões">
        <div className="lp-row">
          <NumField label="L" title="Largura" value={e.w} disabled={locked} onChange={(v) => put({ w: v })} />
          <NumField label="A" title="Altura" value={e.h} disabled={locked} onChange={(v) => put({ h: v })} />
        </div>
      </Block>
      <Block title="Layout">
        {id === "blocos" || id === "chips" ? (
          <NumField
            label="gap"
            title="Espaçamento entre itens"
            value={e.gap}
            disabled={locked}
            onChange={(v) => put({ gap: v })}
          />
        ) : null}
        <span className="lp-cap">Padding (T D B E)</span>
        <BoxField label="Padding" value={e.pad} disabled={locked} onChange={(v) => put({ pad: v })} />
        <span className="lp-cap">Margem (T D B E)</span>
        <BoxField label="Margem" value={e.mar} disabled={locked} onChange={(v) => put({ mar: v })} />
      </Block>
      {text ? (
        <Block title="Tipografia">
          <SelField
            label="Fonte"
            value={e.fonte}
            options={FONTS.map((f) => [f, f])}
            disabled={locked}
            onChange={(v) => put({ fonte: v })}
          />
          <div className="lp-row">
            <NumField
              label="T"
              title="Tamanho da fonte (px)"
              value={e.tam}
              disabled={locked}
              onChange={(v) => put({ tam: v })}
            />
            <SelField
              label="Peso"
              value={e.peso}
              options={WEIGHTS}
              disabled={locked}
              onChange={(v) => put({ peso: v })}
            />
          </div>
          <div className="lp-row">
            <NumField
              label={<i className="fa-solid fa-up-down" aria-hidden="true" />}
              title="Altura da linha"
              value={e.entrelinha}
              step={0.1}
              disabled={locked}
              onChange={(v) => put({ entrelinha: v })}
            />
            <NumField
              label={<i className="fa-solid fa-left-right" aria-hidden="true" />}
              title="Espaço entre letras (px)"
              value={e.espaco}
              step={0.5}
              disabled={locked}
              onChange={(v) => put({ espaco: v })}
            />
          </div>
          <fieldset className="lp-seg">
            <legend className="lp-sr">Alinhamento do texto</legend>
            {TEXT_ALIGN.map(([v, icon, label]) => (
              <button
                key={v}
                type="button"
                className={`carousel-btn${textAlign === v ? " is-on" : ""}`}
                aria-label={label}
                aria-pressed={textAlign === v}
                disabled={locked}
                onClick={() =>
                  shared && v !== "justify"
                    ? repaint(align(data, index, shared, v))
                    : put({ alinh: textAlign === v ? undefined : v })
                }
              >
                <i className={icon} aria-hidden="true" />
              </button>
            ))}
          </fieldset>
          <div className="lp-row">
            <SelField
              label="Caixa"
              value={e.caixaTexto}
              options={CASES}
              disabled={locked}
              onChange={(v) => put({ caixaTexto: v })}
            />
            <SelField
              label="Linha"
              value={e.deco}
              options={DECOS}
              disabled={locked}
              onChange={(v) => put({ deco: v })}
            />
          </div>
          <span className="lp-cap">Cor do texto</span>
          <ColorField label="Cor do texto" value={e.cor} disabled={locked} onChange={(v) => put({ cor: v })} />
        </Block>
      ) : null}
      <Block title="Aparência">
        <div className="lp-row">
          <NumField
            label="%"
            title="Opacidade (0 a 100)"
            value={e.opac}
            placeholder="100"
            disabled={locked}
            onChange={(v) => put({ opac: v })}
          />
          <NumField
            label={<i className="fa-solid fa-vector-square" aria-hidden="true" />}
            title="Raio dos cantos (px)"
            value={e.raio}
            placeholder="0"
            disabled={locked}
            onChange={(v) => put({ raio: v })}
          />
        </div>
      </Block>
      <Block title="Preenchimento">
        <ColorField label="Cor de fundo" value={e.fundo} disabled={locked} onChange={(v) => put({ fundo: v })} />
      </Block>
      <Block title="Contorno">
        <ColorField
          label="Cor do contorno"
          value={e.contornoCor}
          disabled={locked}
          onChange={(v) => put({ contornoCor: v })}
        />
        <NumField
          label="L"
          title="Espessura do contorno (px)"
          value={e.contornoEsp}
          placeholder="0"
          disabled={locked}
          onChange={(v) => put({ contornoEsp: v })}
        />
      </Block>
      <button
        type="button"
        className="carousel-btn lp-reset"
        disabled={locked || !slide.estilos?.[id]}
        onClick={() => repaint(resetEstilo(data, index, id))}
      >
        <i className="fa-solid fa-rotate-left" aria-hidden="true" /> Voltar ao automático
      </button>
    </div>
  );
}
