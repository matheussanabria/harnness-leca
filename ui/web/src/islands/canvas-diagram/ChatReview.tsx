// The review of what the chat wants to change (approved prototype): explanation, notes, before/after line by line,
// accept or discard. Also the strips for "asking the model to repair" and for "the repair did not work".
import { useMemo } from "react";
import type { DiffRow } from "../../features/diagram/lineDiff.ts";
import type { DiagramChat, ReadyReview } from "./useDiagramChat.ts";
import "./chat-review.css";

const CONTEXT = 3;

type Shown = DiffRow | { op: "gap"; hidden: number };

/** Long runs of unchanged lines collapse into one row, so a big diagram still shows the change at a glance. */
function withContext(rows: DiffRow[]): Shown[] {
  const keep = rows.map((row) => row.op !== "same");
  const near = keep.map((_, i) => keep.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some(Boolean));
  const out: Shown[] = [];
  let hidden = 0;
  rows.forEach((row, i) => {
    if (near[i]) {
      if (hidden) out.push({ op: "gap", hidden });
      hidden = 0;
      out.push(row);
    } else hidden += 1;
  });
  if (hidden) out.push({ op: "gap", hidden });
  return out;
}

function DiffTable({ rows }: { rows: DiffRow[] }) {
  const shown = useMemo(() => withContext(rows), [rows]);
  return (
    <div className="chat-review__diff">
      <table aria-label="Diferença entre o código aberto e o proposto">
        <tbody>
          {shown.map((row, index) =>
            row.op === "gap" ? (
              <tr key={`gap-${index}`} className="chat-review__gap">
                <td colSpan={4}>{row.hidden} linhas iguais</td>
              </tr>
            ) : (
              <tr
                key={`${row.before ?? "x"}-${row.after ?? "x"}-${index}`}
                className={`chat-review__row chat-review__row--${row.op}`}
              >
                <td className="n">{row.before ?? ""}</td>
                <td className="n">{row.after ?? ""}</td>
                <td className="s">{row.op === "add" ? "+" : row.op === "del" ? "\u2212" : ""}</td>
                <td className="t">{row.text}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function ReviewPanel({
  review,
  onAccept,
  onDiscard,
}: {
  review: ReadyReview;
  onAccept: () => void;
  onDiscard: () => void;
}) {
  return (
    <section className="chat-review" aria-label="Revisão da alteração da IA">
      <header className="chat-review__head">
        <h2>
          <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Alteração proposta pela IA
        </h2>
        {review.repair && <span className="chat-review__tag">Correção automática</span>}
        <span className="chat-review__counts">
          <b className="add">+{review.added}</b>{" "}
          <b className="del">
            {"\u2212"}
            {review.removed}
          </b>{" "}
          linhas
        </span>
        <span className="chat-review__acts">
          <button
            type="button"
            className="diagram-btn chat-review__accept"
            onClick={onAccept}
            disabled={review.unchanged}
          >
            <i className="fa-solid fa-check" aria-hidden="true" /> Aceitar
          </button>
          <button type="button" className="diagram-btn" onClick={onDiscard}>
            <i className="fa-solid fa-xmark" aria-hidden="true" /> Descartar
          </button>
        </span>
      </header>
      {review.origin && (
        <p className="chat-review__origin">
          <small>Erro da primeira tentativa, já corrigido</small>
          <code>{review.origin}</code>
        </p>
      )}
      <p className="chat-review__say">
        <small>Explicação da IA</small>
        {review.explanation || "A IA não explicou a mudança: confira o antes e o depois."}
      </p>
      {review.notes.length > 0 && (
        <p className="chat-review__notes">
          {review.notes.map((note) => (
            <span key={note}>
              <i className="fa-solid fa-circle-info" aria-hidden="true" /> {note}
            </span>
          ))}
        </p>
      )}
      {review.unchanged ? (
        <p className="chat-review__same" role="status">
          <i className="fa-solid fa-equals" aria-hidden="true" /> A IA devolveu o mesmo diagrama: não há o que aceitar.
        </p>
      ) : (
        <DiffTable rows={review.rows} />
      )}
    </section>
  );
}

export function ChatReview({ chat }: { chat: DiagramChat }) {
  return (
    <>
      {chat.giveUp && (
        <p className="chat-review__giveup" role="alert">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> <span>{chat.giveUp}</span>
          <button type="button" className="diagram-btn" onClick={chat.dismissGiveUp}>
            Fechar
          </button>
        </p>
      )}
      {chat.repairing && (
        <p className="chat-review__repairing" role="status">
          <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> A IA enviou um diagrama com erro
          {chat.repairing.line ? ` (linha ${chat.repairing.line})` : ""}: {chat.repairing.message} Pedi a correção
          automaticamente; aguarde.
        </p>
      )}
      {chat.review && <ReviewPanel review={chat.review} onAccept={chat.accept} onDiscard={chat.discard} />}
      {chat.canUndo && !chat.review && (
        <p className="chat-review__undo" role="status">
          <i className="fa-solid fa-circle-check" aria-hidden="true" /> Alteração da IA aplicada.
          <button type="button" className="diagram-btn" onClick={chat.undo}>
            <i className="fa-solid fa-rotate-left" aria-hidden="true" /> Desfazer (Ctrl+Z)
          </button>
        </p>
      )}
    </>
  );
}
