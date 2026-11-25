// Briefing dialog (EP-26.03): funnel stage, awareness, angle, structure, CTA and goal for the carousel.
import { useEffect, useMemo, useRef, useState } from "react";
import { type Briefing, normalizeBriefing, rankStructures } from "../../features/carousel/briefing.ts";
import { ANGLES, AWARENESS, CTAS, type CtaId, STAGES, type StageId } from "../../features/carousel/library/funnel.ts";
import { findStructure } from "../../features/carousel/library/structures.ts";
import { BriefingPreview } from "./BriefingPreview.tsx";

interface Props {
  open: boolean;
  briefing: Briefing | undefined;
  onClose: () => void;
  onSave: (briefing: Briefing | undefined) => void;
  onSkeleton: (structureId: string) => void;
}

const EMPTY: Briefing = { objetivo: "" };

export function BriefingDialog({ open, briefing, onClose, onSave, onSkeleton }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Briefing>(EMPTY);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setDraft(briefing ?? EMPTY);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, briefing]);

  const ranked = useMemo(() => rankStructures({ etapa: draft.etapa, nivel: draft.nivel }), [draft.etapa, draft.nivel]);
  const structure = findStructure(draft.estrutura);
  const ctas = structure
    ? [...CTAS.filter((c) => structure.ctas.includes(c.id)), ...CTAS.filter((c) => !structure.ctas.includes(c.id))]
    : CTAS;
  const set = (patch: Partial<Briefing>) => setDraft((d) => ({ ...d, ...patch }));
  const save = () => onSave(normalizeBriefing(draft));
  const skeleton = () => {
    if (!structure) return;
    save();
    onSkeleton(structure.id);
    onClose();
  };

  return (
    <dialog ref={ref} className="carousel-dialog" aria-labelledby="carouselBriefingTitle" onClose={onClose}>
      <h3 id="carouselBriefingTitle">Briefing do carrossel</h3>
      <label className="carousel-briefing__field">
        Objetivo do carrossel
        <textarea rows={2} maxLength={200} value={draft.objetivo} onChange={(e) => set({ objetivo: e.target.value })} />
      </label>
      <label className="carousel-briefing__field">
        Etapa do funil
        <select
          value={draft.etapa ?? ""}
          onChange={(e) => set({ etapa: (e.target.value || undefined) as StageId | undefined })}
        >
          <option value="">Escolha</option>
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="carousel-briefing__field">
        Nível de consciência do leitor
        <select
          value={draft.nivel ?? ""}
          onChange={(e) => set({ nivel: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">Escolha</option>
          {AWARENESS.map((a) => (
            <option key={a.level} value={a.level}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="carousel-briefing__field">
        Ângulo
        <select value={draft.angulo ?? ""} onChange={(e) => set({ angulo: e.target.value || undefined })}>
          <option value="">Escolha</option>
          {ANGLES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="carousel-briefing__field">
        Estrutura
        <select value={draft.estrutura ?? ""} onChange={(e) => set({ estrutura: e.target.value || undefined })}>
          <option value="">Escolha</option>
          {ranked.map(({ structure: s, fits }) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {fits ? " (recomendada)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="carousel-briefing__field">
        CTA do último slide
        <select
          value={draft.cta ?? ""}
          onChange={(e) => set({ cta: (e.target.value || undefined) as CtaId | undefined })}
        >
          <option value="">Escolha</option>
          {ctas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {structure?.ctas.includes(c.id) ? " (combina)" : ""}
            </option>
          ))}
        </select>
      </label>
      {structure ? <BriefingPreview structure={structure} /> : null}
      <p className="carousel-dialog__hint">
        O briefing vai junto com cada pedido ao chat. Escreva no chat, por exemplo: escreva o carrossel.
      </p>
      <menu>
        <button type="button" className="carousel-btn" onClick={onClose}>
          Fechar
        </button>
        <button type="button" className="carousel-btn" disabled={!structure} onClick={skeleton}>
          <i className="fa-solid fa-layer-group" aria-hidden="true" /> Montar esqueleto
        </button>
        <button
          type="button"
          className="carousel-btn carousel-btn--primary"
          onClick={() => {
            save();
            onClose();
          }}
        >
          <i className="fa-solid fa-compass" aria-hidden="true" /> Salvar briefing
        </button>
      </menu>
      <p className="carousel-dialog__hint">Montar esqueleto troca os slides atuais; o desfazer volta.</p>
    </dialog>
  );
}
