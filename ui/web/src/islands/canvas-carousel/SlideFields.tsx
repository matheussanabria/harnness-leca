// Fields of the selected slide (type, background, tag, icon, chips, block layout, background image). Lives in the
// "Slide" section of the side dock, under the layer list.
import { iconClass } from "../../features/carousel/normalize.ts";
import type { BlockLayout, Slide, SlideTheme, SlideType } from "../../features/carousel/types.ts";

interface Props {
  slide: Slide;
  onSlide: (patch: Partial<Slide>) => void;
  onImage: (file: File) => void;
}

export function SlideFields({ slide, onSlide, onImage }: Props) {
  return (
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
  );
}
