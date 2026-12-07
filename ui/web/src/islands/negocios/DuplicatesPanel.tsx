import { useCallback, useEffect, useState } from "react";
import { decideDuplicate, fetchDuplicates, type Suggestion } from "../../features/business/api.ts";

/** Reviews duplicate suggestions. Nothing merges without a click; every decision can be undone. */
export function DuplicatesPanel({ onChanged, version }: { onChanged: () => void; version: string }) {
  const [pending, setPending] = useState<Suggestion[]>([]);
  const [merged, setMerged] = useState<Suggestion[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([fetchDuplicates("pending"), fetchDuplicates("merged")]);
      setPending(p.duplicates);
      setMerged(m.duplicates);
    } catch {
      setError("Não foi possível carregar as duplicidades.");
    }
  }, []);
  useEffect(() => void load(), [load, version]);

  const decide = async (id: string, decision: "merge" | "reject" | "undo") => {
    try {
      await decideDuplicate(id, decision);
      await load();
      onChanged();
    } catch {
      setError("Não foi possível aplicar a decisão.");
    }
  };

  return (
    <section className="neg-card" aria-labelledby="neg-dup">
      <h2 id="neg-dup">Revisar duplicidades</h2>
      <p className="neg-mute">
        Nada é unido sem a sua decisão. Cada decisão guarda quem e quando, e pode ser desfeita.
      </p>
      {error && (
        <p role="alert" className="neg-notice">
          {error}
        </p>
      )}
      {pending.length === 0 ? (
        <p className="neg-mute">Nenhuma duplicidade pendente.</p>
      ) : (
        <table className="neg-table">
          <thead>
            <tr>
              <th scope="col">Lugar A</th>
              <th scope="col">Lugar B</th>
              <th scope="col">Evidência</th>
              <th scope="col">Ação</th>
            </tr>
          </thead>
          <tbody>
            {pending.map((s) => (
              <tr key={s.id}>
                <td>{s.a.name}</td>
                <td>{s.b.name}</td>
                <td>
                  {s.evidence.samePhone ? "mesmo telefone, " : ""}
                  {s.evidence.distanceM} m, nome {s.evidence.nameSimilarity.toFixed(2)}
                </td>
                <td>
                  <button type="button" className="neg-primary" onClick={() => decide(s.id, "merge")}>
                    Unir
                  </button>{" "}
                  <button type="button" onClick={() => decide(s.id, "reject")}>
                    Não é o mesmo
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {merged.map((s) => (
        <p key={s.id} className="neg-ok">
          Unido por {s.decidedBy ?? "pessoa"}: {s.a.name} e {s.b.name}.{" "}
          <button type="button" onClick={() => decide(s.id, "undo")}>
            Desfazer
          </button>
        </p>
      ))}
    </section>
  );
}
