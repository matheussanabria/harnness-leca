import { useEffect, useState } from "react";
import { fetchPlace, type PlaceDetail } from "../../features/business/api.ts";
import { orUnknown } from "../../features/business/model.ts";

export function PlaceDetailCard({ id }: { id: string | null }) {
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setPlace(null);
    setFailed(false);
    if (id)
      fetchPlace(id)
        .then(setPlace)
        .catch(() => setFailed(true));
  }, [id]);

  if (!id)
    return (
      <section className="neg-card" aria-live="polite">
        <p className="neg-mute">Escolha um lugar no mapa ou na lista.</p>
      </section>
    );
  if (failed)
    return (
      <section className="neg-card" role="alert">
        Não foi possível abrir o lugar.
      </section>
    );
  if (!place)
    return (
      <section className="neg-card" aria-busy="true">
        Carregando...
      </section>
    );
  return (
    <section className="neg-card" aria-live="polite" aria-label="Detalhe do lugar">
      <h3>{place.name}</h3>
      <table className="neg-table">
        <tbody>
          <tr>
            <th scope="row">Endereço</th>
            <td>{orUnknown(place.address)}</td>
          </tr>
          <tr>
            <th scope="row">Telefone</th>
            <td>{orUnknown(place.phone)}</td>
          </tr>
          <tr>
            <th scope="row">Site</th>
            <td>{orUnknown(place.website)}</td>
          </tr>
        </tbody>
      </table>
      <h4>Origem</h4>
      <ul className="neg-sources">
        {place.sources.map((s) => (
          <li key={`${s.provider}/${s.externalId}`}>
            {s.record.provenance?.source ?? s.provider} · {s.externalId} · coletado em{" "}
            {new Date(s.fetchedAt).toLocaleString("pt-BR")} ·{" "}
            {s.expired ? "conteúdo expirado" : (s.record.provenance?.license ?? "licença desconhecida")}
          </li>
        ))}
      </ul>
    </section>
  );
}
