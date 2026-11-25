// Comparison tab of the results dialog (EP-26.08): rates by angle or by structure across the project carousels.
import { useEffect, useState } from "react";
import { compareBy, percent } from "../../features/carousel/results.ts";
import type { CarouselData } from "../../features/carousel/types.ts";

interface Props {
  loadProject: () => Promise<CarouselData[]>;
}

type By = "angulo" | "estrutura";

export function ResultsCompare({ loadProject }: Props) {
  const [carousels, setCarousels] = useState<CarouselData[] | null>(null);
  const [error, setError] = useState(false);
  const [by, setBy] = useState<By>("angulo");

  useEffect(() => {
    let alive = true;
    loadProject().then(
      (list) => alive && setCarousels(list),
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
  }, [loadProject]);

  if (error) return <p role="alert">Não foi possível carregar os carrosséis do projeto.</p>;
  if (!carousels) return <p>Carregando...</p>;
  const rows = compareBy(carousels, by);

  return (
    <div>
      <div className="carousel-results__tabs">
        {(["angulo", "estrutura"] as const).map((k) => (
          <button key={k} type="button" className="carousel-btn" aria-pressed={by === k} onClick={() => setBy(k)}>
            {k === "angulo" ? "Por ângulo" : "Por estrutura"}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="carousel-dialog__hint">Nenhuma publicação registrada no projeto ainda.</p>
      ) : (
        <table className="carousel-results__table">
          <thead>
            <tr>
              <th>{by === "angulo" ? "Ângulo" : "Estrutura"}</th>
              <th>Publicações</th>
              <th>Alcance</th>
              <th>Salvamento</th>
              <th>Compartilhamento</th>
              <th>Conversa</th>
              <th>Horas por conversa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={r.amostraPequena ? "carousel-results__small" : undefined}>
                <td>
                  {r.name}
                  {r.amostraPequena ? <small> (amostra pequena)</small> : null}
                </td>
                <td>{r.posts}</td>
                <td>{r.alcance}</td>
                <td>{percent(r.salvamento)}</td>
                <td>{percent(r.compartilhamento)}</td>
                <td>{percent(r.conversa)}</td>
                <td>{r.horasPorConversa === null ? "-" : r.horasPorConversa.toFixed(1).replace(".", ",")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
