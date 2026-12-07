import { useMemo, useState } from "react";
import { coverageNotice, type Place, projectPoints, type Scan } from "../../features/business/model.ts";
import { PlaceDetailCard } from "./PlaceDetailCard.tsx";
import { ScanMap } from "./ScanMap.tsx";

export function ResultsView({ scan, places }: { scan: Scan; places: Place[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const points = useMemo(() => projectPoints(places, scan.area), [places, scan.area]);
  const names = useMemo(() => Object.fromEntries(places.map((p) => [p.id, p.name])), [places]);
  const notice = coverageNotice(scan);

  return (
    <section className="neg-card" aria-labelledby="neg-res">
      <h2 id="neg-res">Resultados ({places.length})</h2>
      <p className="neg-notice" role="status">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {notice ? `${notice} ` : ""}A busca em
        mapas não é um censo: lugares sem cadastro na fonte não aparecem. Ausência de telefone ou site significa
        "desconhecido", não "não tem".
      </p>
      {places.length === 0 ? (
        <p className="neg-mute">Nenhum lugar encontrado nesta área para este segmento.</p>
      ) : (
        <div className="neg-split">
          <ScanMap points={points} names={names} selected={selected} onSelect={setSelected} />
          <fieldset className="neg-list" aria-label="Lista de lugares">
            {places.map((p) => (
              <button
                key={p.id}
                type="button"
                className="neg-item"
                aria-pressed={selected === p.id}
                onClick={() => setSelected(p.id)}
              >
                <strong>{p.name}</strong>
                <span className="neg-mute">{p.address ?? "endereço desconhecido"}</span>
              </button>
            ))}
          </fieldset>
        </div>
      )}
      <PlaceDetailCard id={selected} />
    </section>
  );
}
