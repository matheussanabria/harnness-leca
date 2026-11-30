// Switch between the two screens of a transcribed video: "Recortes" (EP-28.04) and "Cortes e legenda".
export type EditView = "clips" | "edit";

export function StepSwitch({ view, onChange }: { view: EditView; onChange: (next: EditView) => void }) {
  return (
    <fieldset className="vp-row vc-switch" aria-label="Tela do vídeo transcrito">
      <button type="button" aria-pressed={view === "clips"} onClick={() => onChange("clips")}>
        <i className="fa-solid fa-scissors" aria-hidden="true" /> Recortes
      </button>
      <button type="button" aria-pressed={view === "edit"} onClick={() => onChange("edit")}>
        <i className="fa-solid fa-closed-captioning" aria-hidden="true" /> Cortes e legenda
      </button>
    </fieldset>
  );
}
