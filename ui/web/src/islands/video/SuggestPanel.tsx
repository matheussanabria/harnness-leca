// "Sugerir recortes" block at the top of the clip list: the call to action, the analysis in progress with cancel,
// and the error box (engine not connected, no transcription, timeout).
import type { SuggestData } from "./useSuggest.ts";

/** `locked` says why suggestions cannot run yet; empty when they can. */
export function SuggestPanel({ s, locked = "" }: { s: SuggestData; locked?: string }) {
  const { job, issue } = s;
  return (
    <>
      <div className="vc-sgc">
        <p>
          <i className="fa-solid fa-wand-magic-sparkles vc-accent" aria-hidden="true" /> <b>Sugerir recortes</b>
          <br />
          <span className="vc-mute">
            {locked || "Uma IA propõe trechos. Nada entra na lista final sem o seu Aceitar."}
          </span>
        </p>
        <button type="button" className="vp-primary" disabled={s.running || !!locked} onClick={s.openDialog}>
          <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Sugerir recortes
        </button>
      </div>
      {s.running && job && (
        <div className="vc-box" role="status" aria-live="polite">
          <b>
            <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> Analisando{job.step ? `: ${job.step}` : ""}
          </b>
          <progress max={100} value={job.percent} aria-label="Progresso da análise" />
          <button type="button" onClick={s.cancel}>
            <i className="fa-solid fa-xmark" aria-hidden="true" /> Cancelar análise
          </button>
        </div>
      )}
      {issue && (
        <div className="vc-box vc-box-bad" role="alert">
          <b>
            <i className="fa-solid fa-circle-xmark vp-bad" aria-hidden="true" /> {issue.title}
          </b>
          <div>{issue.text}</div>
          <div className="vc-acts">
            {issue.action === "other-model" && (
              <button
                type="button"
                className="vp-primary"
                onClick={() => {
                  s.dismiss();
                  s.openDialog();
                }}
              >
                <i className="fa-solid fa-rotate" aria-hidden="true" /> Tentar com outro modelo
              </button>
            )}
            <button type="button" onClick={s.dismiss}>
              Fechar aviso
            </button>
          </div>
        </div>
      )}
    </>
  );
}
