// Results dialog (EP-26.08): publications of this carousel with typed-in insights, and the project comparison.
import { useEffect, useRef, useState } from "react";
import { ANGLES, findAngle } from "../../features/carousel/library/funnel.ts";
import { findStructure, STRUCTURES } from "../../features/carousel/library/structures.ts";
import { draftPublication, MAX_PUBLICATIONS, percent, ratesOf } from "../../features/carousel/results.ts";
import type { CarouselData, Publication } from "../../features/carousel/types.ts";
import { ResultsCompare } from "./ResultsCompare.tsx";

interface Props {
  open: boolean;
  data: CarouselData;
  onClose: () => void;
  onSave: (entry: Publication) => void;
  onRemove: (id: string) => void;
  loadProject: () => Promise<CarouselData[]>;
}

const brDate = (iso: string): string => iso.split("-").reverse().join("/");
type NumKey = "alcance" | "salvamentos" | "compartilhamentos" | "comentarios" | "conversas";
const FIELDS: [NumKey, string][] = [
  ["alcance", "Alcance"],
  ["salvamentos", "Salvamentos"],
  ["compartilhamentos", "Compartilhamentos"],
  ["comentarios", "Comentários"],
  ["conversas", "Conversas (DM ou WhatsApp)"],
];

export function ResultsDialog({ open, data, onClose, onSave, onRemove, loadProject }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"this" | "compare">("this");
  const [draft, setDraft] = useState<Publication>(() => draftPublication(data));

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setDraft(draftPublication(data));
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, data]);

  const list = data.meta.publicacoes ?? [];
  const rates = ratesOf(list);
  const patch = (p: Partial<Publication>) => setDraft((d) => ({ ...d, ...p }));
  const num = (v: string) => Math.max(0, Math.floor(Number(v)) || 0);
  const save = () => {
    onSave(draft);
    setDraft(draftPublication(data));
  };

  return (
    <dialog ref={ref} className="carousel-dialog" aria-labelledby="carouselResultsTitle" onClose={onClose}>
      <h3 id="carouselResultsTitle">Resultados</h3>
      <div className="carousel-results__tabs">
        <button type="button" className="carousel-btn" aria-pressed={tab === "this"} onClick={() => setTab("this")}>
          Este carrossel
        </button>
        <button
          type="button"
          className="carousel-btn"
          aria-pressed={tab === "compare"}
          onClick={() => setTab("compare")}
        >
          Comparar
        </button>
      </div>
      {tab === "compare" ? (
        <ResultsCompare loadProject={loadProject} />
      ) : (
        <>
          <p>
            {`${rates.posts} publicação(ões) · alcance ${rates.alcance} · salvamento ${percent(rates.salvamento)} · compartilhamento ${percent(rates.compartilhamento)} · conversa ${percent(rates.conversa)}`}
            {rates.amostraPequena ? " (amostra pequena: compare depois de pelo menos 3 publicações)" : ""}
          </p>
          <ul className="carousel-results__list">
            {list.map((p) => (
              <li key={p.id}>
                <p>
                  <strong>{brDate(p.data)}</strong> {p.capa}
                </p>
                <p>
                  {[findAngle(p.angulo)?.name, findStructure(p.estrutura)?.name].filter(Boolean).join(" · ")}
                  {` alcance ${p.alcance} · salvamentos ${p.salvamentos} · compartilhamentos ${p.compartilhamentos} · comentários ${p.comentarios} · conversas ${p.conversas}`}
                  {p.horas ? ` · ${p.horas} h` : ""}
                </p>
                {p.notas ? <p>{p.notas}</p> : null}
                <button
                  type="button"
                  className="carousel-btn"
                  aria-label="Remover publicação"
                  onClick={() => onRemove(p.id)}
                >
                  <i className="fa-solid fa-trash" aria-hidden="true" /> Remover
                </button>
              </li>
            ))}
          </ul>
          {list.length < MAX_PUBLICATIONS && (
            <form
              className="carousel-results__form"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <h4>Registrar publicação</h4>
              <label>
                Data
                <input type="date" value={draft.data} onChange={(e) => patch({ data: e.target.value })} />
              </label>
              <label>
                Capa
                <input type="text" value={draft.capa} onChange={(e) => patch({ capa: e.target.value })} />
              </label>
              <label>
                Ângulo
                <select value={draft.angulo ?? ""} onChange={(e) => patch({ angulo: e.target.value || undefined })}>
                  <option value="">Sem ângulo</option>
                  {ANGLES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Estrutura
                <select
                  value={draft.estrutura ?? ""}
                  onChange={(e) => patch({ estrutura: e.target.value || undefined })}
                >
                  <option value="">Sem estrutura</option>
                  {STRUCTURES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              {FIELDS.map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input type="number" min={0} value={draft[k]} onChange={(e) => patch({ [k]: num(e.target.value) })} />
                </label>
              ))}
              <label>
                Horas gastas
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={draft.horas ?? ""}
                  onChange={(e) =>
                    patch({ horas: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })
                  }
                />
              </label>
              <label>
                Notas
                <textarea value={draft.notas} onChange={(e) => patch({ notas: e.target.value })} />
              </label>
              <button type="submit" className="carousel-btn carousel-btn--primary" disabled={draft.alcance === 0}>
                <i className="fa-solid fa-plus" aria-hidden="true" /> Registrar
              </button>
            </form>
          )}
        </>
      )}
      <p className="carousel-dialog__hint">
        Copie os números dos insights do Instagram. Compare períodos iguais e só defina metas depois de quatro semanas
        de dados.
      </p>
      <menu>
        <button type="button" className="carousel-btn" onClick={onClose}>
          Fechar
        </button>
      </menu>
    </dialog>
  );
}
