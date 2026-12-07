import { useEffect, useState } from "react";
import { type Demographics, fetchDemographics } from "../../features/business/api.ts";
import { type CategoryCount, perThousand } from "../../features/business/model.ts";

interface Props {
  scanId: string;
  /** The scan has ended, so the places are final. */
  ready: boolean;
  counts: CategoryCount[];
  total: number;
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

const REASONS: Record<string, string> = {
  no_data:
    "Os dados do Censo ainda não estão nesta instalação. Para o Rio Grande do Sul, rode: node tools/census.js fetch RS",
  outside_data: "Esta área fica fora dos estados já baixados. Baixe o estado com: node tools/census.js fetch <UF>",
  unreadable: "Não foi possível ler o arquivo do Censo.",
};

/** Who lives inside the circle (IBGE Census 2022) and how many businesses there are per thousand residents. */
export function DemographicsCard({ scanId, ready, counts, total }: Props) {
  const [data, setData] = useState<Demographics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setFailed(false);
    fetchDemographics(scanId)
      .then(setData)
      .catch(() => setFailed(true));
  }, [scanId, ready]);

  if (!ready) return null;
  return (
    <section className="neg-demo" aria-labelledby="neg-demo-h">
      <h3 id="neg-demo-h">Quem mora no raio</h3>
      {failed && <p className="neg-mute">Não foi possível consultar os dados do Censo.</p>}
      {data && !data.available && (
        <p className="neg-mute">{REASONS[data.reason ?? ""] ?? "Dados do Censo indisponíveis."}</p>
      )}
      {data?.available && (
        <>
          <dl className="neg-figures">
            <div>
              <dt>Habitantes</dt>
              <dd>{fmt(data.pessoas ?? 0)}</dd>
            </div>
            <div>
              <dt>Domicílios</dt>
              <dd>{fmt(data.domicilios ?? 0)}</dd>
            </div>
            <div>
              <dt>Habitantes por km²</dt>
              <dd>{fmt(data.densityKm2 ?? 0)}</dd>
            </div>
          </dl>
          <table className="neg-table">
            <thead>
              <tr>
                <th>Categoria</th>
                <th>Negócios</th>
                <th>Por mil habitantes</th>
              </tr>
            </thead>
            <tbody>
              {counts.map((c) => (
                <tr key={c.id}>
                  <td>{c.label}</td>
                  <td>{c.count}</td>
                  <td>{perThousand(c.count, data.pessoas ?? 0)}</td>
                </tr>
              ))}
              <tr>
                <th>Todos</th>
                <th>{total}</th>
                <th>{perThousand(total, data.pessoas ?? 0)}</th>
              </tr>
            </tbody>
          </table>
          <p className="neg-mute">
            {(data.municipios ?? []).map((m) => `${m.name}: ${fmt(m.pessoas)} hab.`).join(" · ")}
            {data.bairros?.length
              ? ` · Bairros: ${data.bairros.map((b) => `${b.name} ${fmt(b.pessoas)}`).join(", ")}`
              : ""}
          </p>
          <p className="neg-mute">
            Fonte: {data.source}, {data.sectors} setores censitários. Estimativa: cada setor entra na proporção da sua
            área dentro do círculo. A comparação com o município não é feita porque só buscamos os negócios deste raio.
          </p>
        </>
      )}
    </section>
  );
}
