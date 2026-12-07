// What each destination of a clip will generate (EP-35.07): one video, or the parts when the clip passes the limit.

import type { Clip } from "../../features/video/clips-model.ts";
import { lengthLabel, type Output, outputsOf, showsOutputs } from "../../features/video/platform-split.ts";

function Row({ o }: { o: Output }) {
  const split = o.parts > 1;
  return (
    <li className="vc-out">
      <b>{o.label}</b>
      <span className={`vc-out-tag${split ? " vc-out-split" : ""}`}>
        <i className={`fa-solid ${split ? "fa-scissors" : "fa-circle-check"}`} aria-hidden="true" />{" "}
        {split ? `${o.parts} partes de até ${lengthLabel(o.maxSeconds)}` : "1 vídeo"}
      </span>
      <span className="vc-mute vc-small-text">limite {lengthLabel(o.maxSeconds)}</span>
      {o.leftOut > 0 && (
        <span className="vc-warn vc-small-text" role="note">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> Máximo de {o.parts} partes: sobram{" "}
          {o.leftOut}. Encurte o corte ou escolha outro destino.
        </span>
      )}
    </li>
  );
}

export function PlatformOutputs({ clip }: { clip: Clip }) {
  const outputs = outputsOf(clip);
  if (!showsOutputs(outputs)) return null;
  const splits = outputs.some((o) => o.parts > 1);
  return (
    <div className="vc-outs">
      <ul aria-label="O que cada destino gera">
        {outputs.map((o) => (
          <Row key={o.target} o={o} />
        ))}
      </ul>
      {splits && (
        <p className="vc-mute vc-small-text">
          <i className="fa-solid fa-circle-info" aria-hidden="true" /> Os cortes das partes caem no fim de uma frase.
          Confira no player antes de aprovar.
        </p>
      )}
    </div>
  );
}
