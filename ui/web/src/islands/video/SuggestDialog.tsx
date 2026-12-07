// "Sugerir recortes" dialog: engine and model, what is sent, consent for remote engines, count, destination, estimate.
import { useEffect, useRef, useState } from "react";
import { stamp } from "../../features/video/clips-model.ts";
import { TARGETS, targetRangeText } from "../../features/video/model.ts";
import {
  type Choice,
  canRun,
  choiceLabel,
  consentText,
  defaultChoice,
  type EngineInfo,
  estimate,
  type GameInfo,
  resolveChoice,
  type SuggestRequest,
} from "../../features/video/suggest-model.ts";
import { EngineChoice } from "./EngineChoice.tsx";
import { GameField } from "./GameField.tsx";

interface Props {
  open: boolean;
  onClose: () => void;
  engines: EngineInfo[] | null;
  failed: boolean;
  games: GameInfo[] | null;
  gamesFailed: boolean;
  source: string;
  durationMs: number;
  rerun: boolean;
  busy: boolean;
  onRun: (request: SuggestRequest, label: string) => void;
}

export function SuggestDialog({
  open,
  onClose,
  engines,
  failed,
  games,
  gamesFailed,
  source,
  durationMs,
  rerun,
  busy,
  onRun,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [consent, setConsent] = useState(false);
  const [count, setCount] = useState<5 | 10>(5);
  const [target, setTarget] = useState("reels");
  const [game, setGame] = useState("");
  const picked = engines ? resolveChoice(engines, choice) : null;
  const remote = picked?.engine.where === "remote";
  const ready = canRun(picked?.engine ?? null, consent);

  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) {
      setConsent(false);
      d.showModal();
    }
    if (!open && d?.open) d.close();
  }, [open]);

  useEffect(() => {
    if (engines && !resolveChoice(engines, choice)) setChoice(defaultChoice(engines));
  }, [engines, choice]);

  useEffect(() => {
    if (open && picked) ref.current?.querySelector<HTMLInputElement>("input[name=vc-eng]:checked")?.focus();
  }, [open, !!picked]);

  const pick = (next: Choice) => {
    if (next.engineId !== choice?.engineId) setConsent(false);
    setChoice(next);
  };
  const est = picked ? estimate(picked.engine, picked.model, durationMs) : null;
  const run = () =>
    picked &&
    onRun(
      {
        engine: picked.engine.id,
        model: picked.model.id,
        count,
        target,
        ...(game ? { game } : {}),
        consent: remote ? consent : false,
      },
      choiceLabel(picked.engine, picked.model),
    );
  return (
    <dialog ref={ref} className="vc-dialog vc-sgdlg" aria-labelledby="vc-sg-title" onClose={onClose}>
      <h2 id="vc-sg-title">Sugerir recortes</h2>
      <p className="vc-mute vc-flush">
        Fonte <b>{source.replace("bruto/", "")}</b>, {stamp(durationMs).slice(0, -2)}. A IA só propõe; você aceita,
        edita ou descarta.
      </p>
      {!engines && !failed && <p role="status">Procurando os motores deste computador…</p>}
      {failed && (
        <p className="vp-bad" role="alert">
          Não foi possível ler a lista de motores. Feche e tente de novo.
        </p>
      )}
      {engines && <EngineChoice engines={engines} value={choice} onChange={pick} />}
      {engines && !picked && (
        <p className="vp-warn" role="status">
          Nenhum motor disponível agora. Conecte um deles e abra o painel de novo.
        </p>
      )}
      <fieldset className="vc-plain">
        <legend className="vc-gh">O que será enviado</legend>
        <div>
          <i className="fa-solid fa-circle-check vp-ok" aria-hidden="true" /> Texto com os tempos{" "}
          <span className="vc-mute">(sempre; sem áudio, vídeo ou imagem)</span>
        </div>
      </fieldset>
      {picked && remote && (
        <fieldset className="vc-cons" aria-label="Consentimento de envio">
          <p>
            <i className="fa-solid fa-shield-halved vp-warn" aria-hidden="true" /> {consentText(picked.engine)}
          </p>
          <label className="vc-check">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>Entendi e autorizo este envio</span>
          </label>
        </fieldset>
      )}
      <div className="vc-fields">
        <fieldset className="vc-plain">
          <legend className="vc-gh">Quantas sugestões</legend>
          {([5, 10] as const).map((n) => (
            <label className="vc-check" key={n}>
              <input type="radio" name="vc-count" checked={count === n} onChange={() => setCount(n)} /> {n}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="vc-sg-dest">Destino padrão das sugestões</label>
          <select id="vc-sg-dest" value={target} onChange={(e) => setTarget(e.target.value)}>
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.short}, {targetRangeText(t)}
              </option>
            ))}
          </select>
        </div>
        <GameField games={games} failed={gamesFailed} value={game} onChange={setGame} />
      </div>
      <div className="vc-est" aria-live="polite">
        {est ? (
          <>
            <i className="fa-solid fa-hourglass-half" aria-hidden="true" /> Tempo estimado: <b>{est.time}</b> ·{" "}
            <i className="fa-solid fa-coins" aria-hidden="true" /> Custo: <b>{est.cost}</b>.{" "}
            <span className="vc-mute">Estimativa do estudo para esta duração, não garantia.</span>
          </>
        ) : (
          "Escolha um motor para ver a estimativa."
        )}
      </div>
      {rerun && (
        <p className="vc-mute vc-small">
          <i className="fa-solid fa-rotate" aria-hidden="true" /> Rodar de novo <b>troca as sugestões pendentes</b> e{" "}
          <b>mantém as já aceitas</b>.
        </p>
      )}
      <div className="vp-row vc-dialog-acts">
        <span className="vc-mute vc-small vc-hint" id="vc-sg-hint">
          {picked && remote && !consent ? "Marque a autorização de envio para continuar." : ""}
        </span>
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="vp-primary"
          disabled={!ready || busy}
          aria-describedby="vc-sg-hint"
          onClick={run}
        >
          <i className={`fa-solid ${busy ? "fa-spinner fa-spin" : "fa-play"}`} aria-hidden="true" /> Sugerir {count}{" "}
          recortes
        </button>
      </div>
    </dialog>
  );
}
