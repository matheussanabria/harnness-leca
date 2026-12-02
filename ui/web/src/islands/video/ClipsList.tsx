// List of clips of the "Recortes" step, with the guide when it is empty and the card of a mark in progress.
import { type ReactNode, useState } from "react";
import { toggleOpen } from "../../features/video/clip-editor.ts";
import { stamp } from "../../features/video/clips-model.ts";
import { entityNames, visibleItems } from "../../features/video/entity-filter.ts";
import type { EditorSource } from "./ClipEditor.tsx";
import { ClipItem } from "./ClipItem.tsx";
import { EntityFilter } from "./EntityFilter.tsx";
import type { ClipOps } from "./useClipOps.ts";
import type { ClipsData } from "./useClips.ts";

interface Props {
  data: ClipsData;
  ops: ClipOps;
  previewId: string | null;
  /** Block under the heading (the "Sugerir recortes" panel). */
  top?: ReactNode;
  /** What the editor of a card needs (EP-37.02). */
  editor?: EditorSource;
}

function Guide() {
  return (
    <>
      <p className="vc-mute vc-flush">Nenhum recorte ainda. Como marcar:</p>
      <ol className="vc-guide">
        <li>
          <i className="fa-solid fa-play" aria-hidden="true" />
          <span>
            Toque a fonte e pare onde o trecho começa. Use <kbd>I</kbd> ou <b>Marcar início</b>.
          </span>
        </li>
        <li>
          <i className="fa-solid fa-flag-checkered" aria-hidden="true" />
          <span>
            Leve o player até o fim e use <kbd>O</kbd> ou <b>Marcar fim</b>.
          </span>
        </li>
        <li>
          <i className="fa-solid fa-i-cursor" aria-hidden="true" />
          <span>Ou arraste sobre as palavras na transcrição: os limites encaixam nas palavras.</span>
        </li>
        <li>
          <i className="fa-solid fa-wave-square" aria-hidden="true" />
          <span>Blocos cinza na linha do tempo não têm fala: procure onde o gráfico sobe.</span>
        </li>
      </ol>
    </>
  );
}

export function ClipsList({ data, ops, previewId, top, editor }: Props) {
  const { items } = data;
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setEntity] = useState<string | null>(null);
  // A name that no pending suggestion cites any more (accepted, discarded) no longer filters.
  const entity = picked !== null && entityNames(items).includes(picked) ? picked : null;
  const shown = visibleItems(items, entity);
  const accepted = items.filter((c) => c.state === "accepted").length;
  return (
    <section className="vp-card vc-listcard" aria-labelledby="vc-list-title">
      <h2 id="vc-list-title" tabIndex={-1}>
        <i className="fa-solid fa-scissors" aria-hidden="true" /> Recortes <span className="vp-mute">({accepted})</span>
      </h2>
      {top}
      <EntityFilter items={items} active={entity} onChange={setEntity} />
      {ops.mark !== null && (
        <ul className="vc-clips">
          <li className="vc-clip vc-pending" aria-label="Marcação em andamento">
            <b>
              <i className="fa-solid fa-hourglass-half vp-warn" aria-hidden="true" /> Início em {stamp(ops.mark)}
            </b>
            <div className="vp-mute">
              Aguardando o fim: leve o player até o ponto e use <kbd>O</kbd> ou selecione palavras.
            </div>
            <div className="vc-acts">
              <button type="button" onClick={ops.cancelMark}>
                <i className="fa-solid fa-xmark" aria-hidden="true" /> Cancelar marcação
              </button>
            </div>
          </li>
        </ul>
      )}
      {items.length === 0 && ops.mark === null && <Guide />}
      {items.length > 0 && (
        <ul className="vc-clips" aria-label="Lista de recortes">
          {shown.map((c) => (
            <ClipItem
              key={c.id}
              clip={c}
              n={items.indexOf(c) + 1}
              all={items}
              ops={ops}
              previewing={previewId === c.id}
              limitMs={data.limitMs}
              editor={editor}
              open={openId === c.id}
              onToggle={(id) => setOpenId((cur) => toggleOpen(cur, id))}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
