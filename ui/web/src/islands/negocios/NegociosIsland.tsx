// Location engine screen (EP-38.08): configure, follow, results and duplicates review in one page.

import { isFinal, statusLabel } from "../../features/business/model.ts";
import type { IslandProps } from "../../shared/island";
import { DuplicatesPanel } from "./DuplicatesPanel.tsx";
import "./negocios.css";
import { ResultsView } from "./ResultsView.tsx";
import { ScanForm } from "./ScanForm.tsx";
import { useScan } from "./useScan.ts";

export function NegociosIsland(_props: IslandProps) {
  const { scan, places, error, start, cancel, reload } = useScan();
  const running = scan !== null && !isFinal(scan.status);

  return (
    <div className="neg-page">
      <h1>
        <i className="fa-solid fa-location-crosshairs" aria-hidden="true" /> Motor de localização
      </h1>
      <p className="neg-mute">Descubra estabelecimentos por área e segmento, com origem e data em cada dado.</p>
      <ScanForm busy={running} onStart={start} />
      {error && (
        <p className="neg-notice" role="alert">
          {error}
        </p>
      )}
      {scan && (
        <section className="neg-card" aria-labelledby="neg-follow">
          <h2 id="neg-follow">Acompanhar a busca</h2>
          <p>
            Estado: <span className="neg-badge">{statusLabel(scan.status)}</span> · {scan.counts.saved ?? 0} lugares
            salvos · {scan.requests} consulta(s)
          </p>
          {running && (
            <p>
              <button type="button" onClick={cancel}>
                Cancelar
              </button>
            </p>
          )}
        </section>
      )}
      {scan && isFinal(scan.status) && scan.status !== "cancelled" && <ResultsView scan={scan} places={places} />}
      <DuplicatesPanel onChanged={() => void reload()} version={`${scan?.id ?? ""}:${scan?.status ?? ""}`} />
    </div>
  );
}
