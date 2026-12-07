import { useEffect, useState } from "react";
import { BusinessApiError, type Estimate, fetchEstimate, fetchSegments } from "../../features/business/api.ts";
import { parseForm } from "../../features/business/model.ts";

interface Props {
  busy: boolean;
  onStart: (request: Record<string, unknown>) => Promise<boolean>;
}

export function ScanForm({ busy, onStart }: Props) {
  const [segments, setSegments] = useState<{ id: string; label: string }[]>([]);
  const [form, setForm] = useState({ segment: "", lat: "", lon: "", radiusM: "1500" });
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    fetchSegments()
      .then((a) => {
        setSegments(a.segments);
        setForm((f) => ({ ...f, segment: f.segment || a.segments[0]?.id || "" }));
      })
      .catch(() => setProblems(["Não foi possível carregar os segmentos."]));
  }, []);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setEstimate(null);
  };

  const check = async () => {
    const parsed = parseForm(form);
    if (!parsed.ok) {
      setProblems(parsed.problems);
      return null;
    }
    setProblems([]);
    try {
      const est = await fetchEstimate({ ...parsed.value, provider: "overpass" });
      setEstimate(est);
      return { parsed: parsed.value, est };
    } catch (e) {
      setProblems([e instanceof BusinessApiError ? e.message : "Não foi possível estimar."]);
      return null;
    }
  };

  const run = async () => {
    const got = await check();
    if (!got) return;
    // A paid source needs the person's explicit confirmation of the estimated cost; free ones go straight through.
    if (
      got.est.costUsd > 0 &&
      !window.confirm(`Esta busca custa cerca de US$ ${got.est.costUsd.toFixed(2)}. Confirmar?`)
    )
      return;
    await onStart({ ...got.parsed, provider: "overpass", confirmedCostUsd: got.est.costUsd });
  };

  return (
    <section className="neg-card" aria-labelledby="neg-config">
      <h2 id="neg-config">Configurar a busca</h2>
      <div className="neg-form">
        <label>
          Segmento
          <select value={form.segment} onChange={set("segment")}>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Latitude
          <input value={form.lat} onChange={set("lat")} inputMode="decimal" placeholder="-22.7253" />
        </label>
        <label>
          Longitude
          <input value={form.lon} onChange={set("lon")} inputMode="decimal" placeholder="-47.6492" />
        </label>
        <label>
          Raio (metros)
          <input value={form.radiusM} onChange={set("radiusM")} inputMode="numeric" />
        </label>
      </div>
      {problems.length > 0 && (
        <ul className="neg-notice" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {estimate && (
        <p className="neg-mute">
          Estimativa: <strong>{estimate.requests} consulta(s)</strong>, custo{" "}
          <strong>US$ {estimate.costUsd.toFixed(2)}</strong>. Licença {estimate.license.name}: os dados ficam só nesta
          instalação.
        </p>
      )}
      <div className="neg-actions">
        <button type="button" onClick={check} disabled={busy}>
          Estimar
        </button>
        <button type="button" className="neg-primary" onClick={run} disabled={busy}>
          <i className="fa-solid fa-play" aria-hidden="true" /> Buscar
        </button>
      </div>
    </section>
  );
}
