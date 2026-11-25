// Side panel: brand fields shared by every slide, and the fields of the selected slide (type, background, tag,
// icon, chips, block layout, background image). Text fields commit on change, like the MVP.
import type { ReactNode } from "react";
import { iconClass } from "../../features/carousel/normalize.ts";
import type { BlockLayout, CarouselMeta, Slide, SlideTheme, SlideType } from "../../features/carousel/types.ts";

interface Props {
  meta: CarouselMeta;
  slide: Slide;
  onMeta: (patch: Partial<CarouselMeta>) => void;
  onSlide: (patch: Partial<Slide>) => void;
  onImage: (file: File) => void;
  onClose: () => void;
  /** Extra sections shown above the brand fields (the business profile, EP-26.02). */
  children?: ReactNode;
}

export function SidePanel({ meta, slide, onMeta, onSlide, onImage, onClose, children }: Props) {
  // Inputs are controlled; only the chips list is read on blur (keyed by slide, so it resets on another slide).
  return (
    <aside className="carousel-panel" aria-label="Editar marca e slide">
      <div className="carousel-panel__head">
        <b>Editar</b>
        <button type="button" className="carousel-btn" aria-label="Fechar painel" title="Fechar" onClick={onClose}>
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
      {children}
      <fieldset>
        <legend>Marca (todos os slides)</legend>
        <label>
          @perfil <input value={meta.handle} onChange={(e) => onMeta({ handle: e.target.value })} />
        </label>
        <label>
          Nome no topo <input value={meta.marca} onChange={(e) => onMeta({ marca: e.target.value })} />
        </label>
        <label>
          Data <input value={meta.data} onChange={(e) => onMeta({ data: e.target.value })} />
        </label>
        <div className="carousel-panel__row">
          <label>
            Destaque (fundo escuro){" "}
            <input type="color" value={meta.destaque} onChange={(e) => onMeta({ destaque: e.target.value })} />
          </label>
          <label>
            Destaque (fundo claro){" "}
            <input
              type="color"
              value={meta.destaqueClaro ?? meta.destaque}
              onChange={(e) => onMeta({ destaqueClaro: e.target.value })}
            />
          </label>
        </div>
        <label className="chk">
          <input type="checkbox" checked={meta.alternar} onChange={(e) => onMeta({ alternar: e.target.checked })} />{" "}
          Alternar fundo claro/escuro
        </label>
        <label className="chk">
          <input type="checkbox" checked={meta.rodape} onChange={(e) => onMeta({ rodape: e.target.checked })} /> Mostrar
          "ARRASTA" e pontos
        </label>
        <label>
          Legenda do post{" "}
          <textarea rows={3} value={meta.legenda} onChange={(e) => onMeta({ legenda: e.target.value })} />
        </label>
      </fieldset>
      <fieldset>
        <legend>Este slide</legend>
        <label>
          Tipo
          <select value={slide.tipo} onChange={(e) => onSlide({ tipo: e.target.value as SlideType })}>
            <option value="capa">Capa</option>
            <option value="conteudo">Conteúdo</option>
            <option value="cta">Chamada final</option>
          </select>
        </label>
        <label>
          Fundo
          <select value={slide.tema} onChange={(e) => onSlide({ tema: e.target.value as SlideTheme })}>
            <option value="auto">Automático</option>
            <option value="claro">Claro</option>
            <option value="escuro">Escuro</option>
          </select>
        </label>
        <label>
          Etiqueta{" "}
          <input
            value={slide.tag}
            placeholder="ex.: COMO FUNCIONA"
            maxLength={60}
            onChange={(e) => onSlide({ tag: e.target.value })}
          />
        </label>
        <label>
          Ícone (Font Awesome){" "}
          <input
            value={slide.icone}
            placeholder="ex.: fa-code"
            onChange={(e) => onSlide({ icone: iconClass(e.target.value) })}
          />
        </label>
        <label>
          Etiquetas no rodapé (separe com vírgula)
          <input
            key={`c${slide.id}`}
            defaultValue={slide.chips.join(", ")}
            onBlur={(e) =>
              onSlide({
                chips: e.target.value
                  .split(",")
                  .map((c) => c.trim())
                  .filter(Boolean)
                  .slice(0, 12),
              })
            }
          />
        </label>
        {slide.blocos.length ? (
          <label>
            Layout dos blocos
            <select value={slide.layout} onChange={(e) => onSlide({ layout: e.target.value as BlockLayout })}>
              <option value="lista">Lista</option>
              <option value="riscados">Riscados</option>
              <option value="colunas">Colunas</option>
              <option value="linha">Linha do tempo</option>
            </select>
          </label>
        ) : null}
        <label>
          Imagem de fundo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImage(f);
              e.target.value = "";
            }}
          />
        </label>
        {slide.imagem ? (
          <button type="button" className="carousel-btn" onClick={() => onSlide({ imagem: null })}>
            <i className="fa-regular fa-image" aria-hidden="true" /> Remover imagem
          </button>
        ) : null}
      </fieldset>
      <p className="carousel-panel__hint">
        Clique num texto do slide para editar. Selecione palavras e use a estrela para destacar na cor da marca.
      </p>
    </aside>
  );
}
