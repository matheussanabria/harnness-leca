// Brand fields shared by every slide (handle, top name, date, highlight colours, footer, caption). Lives in the
// "Marca e perfil" section of the side dock. Text fields commit on change, like the MVP.
import type { CarouselMeta } from "../../features/carousel/types.ts";

interface Props {
  meta: CarouselMeta;
  onMeta: (patch: Partial<CarouselMeta>) => void;
}

export function BrandFields({ meta, onMeta }: Props) {
  return (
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
        Legenda do post <textarea rows={3} value={meta.legenda} onChange={(e) => onMeta({ legenda: e.target.value })} />
      </label>
    </fieldset>
  );
}
