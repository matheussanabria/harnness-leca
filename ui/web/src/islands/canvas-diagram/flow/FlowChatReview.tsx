// The review of what the chat wants to change in the flow (approved prototype): explanation, notes, the list of
// changes, the "reorganize" option (off by default), accept or discard. Also the strips for "asking the model to
// repair", "the repair did not work" and the undo offer.
import type { ChangeKind } from "../../../features/flow/chatReview.ts";
import "../chat-review.css";
import "./flow-review.css";
import type { FlowChat, FlowReview } from "./useFlowChatBridge.ts";

const ICON: Record<ChangeKind, string> = { add: "fa-plus", change: "fa-pen", remove: "fa-minus" };

function ReviewPanel({ review, chat }: { review: FlowReview; chat: FlowChat }) {
  const wait = chat.placed === null;
  return (
    <section className="chat-review" aria-label="Revisão da alteração da IA">
      <header className="chat-review__head">
        <h2>
          <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Alteração proposta pela IA
        </h2>
        {review.repair && <span className="chat-review__tag">Correção automática</span>}
        <span className="chat-review__acts">
          <label className="flow-review__organize">
            <input type="checkbox" checked={chat.organize} onChange={(e) => chat.setOrganize(e.target.checked)} />{" "}
            Reorganizar o desenho ao aceitar
          </label>
          <button
            type="button"
            className="diagram-btn chat-review__accept"
            onClick={chat.accept}
            disabled={review.unchanged || wait}
          >
            <i className="fa-solid fa-check" aria-hidden="true" /> Aceitar
          </button>
          <button type="button" className="diagram-btn" onClick={chat.discard}>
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
        {review.explanation || "A IA não explicou a mudança: confira a lista e o desenho."}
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
          <i className="fa-solid fa-equals" aria-hidden="true" /> A IA devolveu o mesmo fluxo: não há o que aceitar.
        </p>
      ) : (
        <ul className="flow-review__changes" aria-label="Mudanças">
          {review.changes.map((change, index) => (
            <li key={`${change.kind}-${change.what}-${index}`} className={`flow-review__change--${change.kind}`}>
              <i className={`fa-solid ${ICON[change.kind]}`} aria-hidden="true" />
              <span>
                {change.what === "node" ? "Nó" : "Ligação"} {change.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FlowChatReview({ chat }: { chat: FlowChat }) {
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
          <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> A IA enviou um fluxo com problema:{" "}
          {chat.repairing} Pedi a correção automaticamente; aguarde.
        </p>
      )}
      {chat.review && <ReviewPanel review={chat.review} chat={chat} />}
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
