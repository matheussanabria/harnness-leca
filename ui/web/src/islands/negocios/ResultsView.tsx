import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCategories } from "../../features/business/api.ts";
import {
  categoryOf,
  circleOnView,
  countByCategory,
  coverageNotice,
  isFinal,
  type Place,
  projectPoints,
  type Scan,
  sourceCredit,
  tilesFor,
} from "../../features/business/model.ts";
import { DemographicsCard } from "./DemographicsCard.tsx";
import { PlaceDetailCard } from "./PlaceDetailCard.tsx";
import { ScanMap } from "./ScanMap.tsx";
import { useMapView } from "./useMapView.ts";

type Catalog = { id: string; label: string }[];

export function ResultsView({ scan, places: all }: { scan: Scan; places: Place[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Catalog>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [streets, setStreets] = useState(true);
  useEffect(() => {
    fetchCategories()
      .then((a) => setCatalog(a.categories))
      .catch(() => setCatalog([]));
  }, []);
  const counts = useMemo(() => countByCategory(all, catalog), [all, catalog]);
  const labels = useMemo(() => new Map(catalog.map((c) => [c.id, c.label])), [catalog]);
  const places = useMemo(
    () => (category ? all.filter((p) => categoryOf(p, catalog) === category) : all),
    [all, category, catalog],
  );
  const map = useMapView(scan.area);
  const points = useMemo(() => projectPoints(places, map.view), [places, map.view]);
  const names = useMemo(() => Object.fromEntries(places.map((p) => [p.id, p.name])), [places]);
  const tiles = useMemo(() => (streets ? tilesFor(map.view) : []), [streets, map.view]);
  const circle = useMemo(() => circleOnView(scan.area, map.view), [scan.area, map.view]);
  const { reveal } = map;
  const select = useCallback(
    (id: string) => {
      setSelected(id);
      const place = all.find((p) => p.id === id);
      if (place) reveal(place.lat, place.lon);
    },
    [all, reveal],
  );
  // The list follows the selection, whichever side it came from (map pin or list).
  useEffect(() => {
    if (selected) document.getElementById(`neg-item-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const notice = coverageNotice(scan);

  return (
    <section className="neg-card" aria-labelledby="neg-res">
      <h2 id="neg-res">
        Negócios encontrados ({places.length}
        {category ? ` de ${all.length}` : ""})
      </h2>
      {counts.length > 0 && (
        <fieldset className="neg-chips" aria-label="Filtrar por categoria">
          <button type="button" className="neg-chip" aria-pressed={category === null} onClick={() => setCategory(null)}>
            Todas ({all.length})
          </button>
          {counts.map((c) => (
            <button
              key={c.id}
              type="button"
              className="neg-chip"
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
            >
              {c.label} ({c.count})
            </button>
          ))}
        </fieldset>
      )}
      <label className="neg-toggle">
        <input type="checkbox" checked={streets} onChange={(e) => setStreets(e.target.checked)} /> Mostrar ruas no mapa
      </label>
      <p className="neg-notice" role="status">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {notice ? `${notice} ` : ""}A busca em
        mapas não é um censo: lugares sem cadastro na fonte não aparecem. A categoria é inferida das etiquetas do mapa.
        Ausência de telefone ou site significa "desconhecido", não "não tem".
      </p>
      {places.length === 0 ? (
        <p className="neg-mute">Nenhum negócio encontrado nesta área{category ? " nesta categoria" : ""}.</p>
      ) : (
        <div className="neg-split">
          <ScanMap
            points={points}
            names={names}
            selected={selected}
            onSelect={select}
            credit={sourceCredit(scan.provider)}
            tiles={tiles}
            circle={circle}
            zoom={map.zoom}
            onZoom={map.zoomBy}
            onPan={map.panBy}
            onReset={map.reset}
          />
          <fieldset className="neg-list" aria-label="Lista de negócios">
            {places.map((p) => (
              <button
                key={p.id}
                id={`neg-item-${p.id}`}
                type="button"
                className="neg-item"
                aria-pressed={selected === p.id}
                onClick={() => select(p.id)}
              >
                <strong>{p.name}</strong>
                <span className="neg-mute">
                  {labels.get(categoryOf(p, catalog)) ?? "Outros"} · {p.address ?? "endereço desconhecido"}
                </span>
              </button>
            ))}
          </fieldset>
        </div>
      )}
      <DemographicsCard scanId={scan.id} ready={isFinal(scan.status)} counts={counts} total={all.length} />
      <PlaceDetailCard id={selected} />
    </section>
  );
}
