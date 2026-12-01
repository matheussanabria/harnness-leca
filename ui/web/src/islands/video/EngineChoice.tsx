// Radio group of engines and models of the suggestion dialog: local first, then the ones that send the text out.
import {
  type Choice,
  choiceKey,
  type EngineInfo,
  groupEngines,
  isChoosable,
  parseChoice,
} from "../../features/video/suggest-model.ts";

interface Props {
  engines: EngineInfo[];
  value: Choice | null;
  onChange: (c: Choice) => void;
}

function Row({ engine, value, onChange }: { engine: EngineInfo; value: Choice | null; onChange: Props["onChange"] }) {
  const ok = isChoosable(engine);
  const why = engine.soon ? "em breve" : !engine.available ? (engine.reason ?? "não conectado") : "";
  if (!ok || engine.models.length === 0)
    return (
      <label className="vc-eng vc-eng-off">
        <input type="radio" name="vc-eng" value={`${engine.id}::`} disabled />
        <span>
          <b>{engine.label}</b> <span className="vc-badge vc-slow">{why || "sem modelos instalados"}</span>
        </span>
      </label>
    );
  return (
    <>
      {engine.models.map((model) => {
        const key = choiceKey({ engineId: engine.id, modelId: model.id });
        return (
          <label className="vc-eng" key={key}>
            <input
              type="radio"
              name="vc-eng"
              value={key}
              checked={!!value && choiceKey(value) === key}
              onChange={(e) => {
                const next = parseChoice(e.target.value);
                if (next) onChange(next);
              }}
            />
            <span>
              <b>
                {engine.label} · {model.label}
              </b>
              <br />
              <span className="vc-mute">{model.note}</span>
            </span>
          </label>
        );
      })}
    </>
  );
}

export function EngineChoice({ engines, value, onChange }: Props) {
  const { local, remote } = groupEngines(engines);
  return (
    <div role="radiogroup" aria-labelledby="vc-eg">
      <div id="vc-eg" className="vc-gh">
        Motor e modelo
      </div>
      {local.length > 0 && <h3 className="vc-h3">Neste computador</h3>}
      {local.map((e) => (
        <Row key={e.id} engine={e} value={value} onChange={onChange} />
      ))}
      {remote.length > 0 && (
        <h3 className="vc-h3">
          Fora deste computador <span className="vc-mute vc-normal">(o texto é enviado)</span>
        </h3>
      )}
      {remote.map((e) => (
        <Row key={e.id} engine={e} value={value} onChange={onChange} />
      ))}
    </div>
  );
}
