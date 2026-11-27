// @ts-check
// Envio de mensagens e consumo do streaming com cancelamento e sessão canônica.
import { CHAT_CONFLICT_MESSAGE, chatPresence } from "./chat-tabs.js";
import { $, showToast } from "../shared/dom.js";
import { state, saveActiveChatState, clearChatDraft } from "../shared/state.js";
import { attachmentsBusy, hasAttachments, attachmentLabel, attachmentPrompt, clearChatAttachments } from "./chat-attachments.js";
import { wrapAtelierPrompt, applyAtelierReply, getAtelierChatContext } from "./prototype-chat-bridge.js";
import { runAtelierAgentStream } from "./prototype-atelier-agent-dispatcher.js";
import { cs } from "./chat-store.js";
import { isChatOrigin } from "./chat-origin-guard.js";
import { scheduleChatRender, cancelChatRender } from "./chat-render-scheduler.js";
import { markChatStreaming } from "./chat-streaming-marker.js";
import { setChatStatus, setStreamingUI } from "./chat-stream-ui.js";
import { errorInfoFrom, clientErrorInfo, applyPermissionEvent } from "./chat-errors-permissions.js";
import { renderChatHistory } from "./chat-render.js";
import { saveCurrentChat } from "./chat-persist.js";
import { chatPresentation } from "./chat-presentations.js";
import { isChatStreamingFor, setChatStreaming, setChatAbortController } from "./chat-execution-store.js";
import { getEngineSession, setEngineSession } from "./chat-session-store.js";
import { hiaStatusFromThinking, applyHiaFeedback } from "./chat-hia-feedback.js";
import { runComparison } from "./chat-send-compare.js";
import { isWorkflowCommandText, runChatWorkflowCommand } from "./chat-workflow-command.js";
import { consumeChatStream } from "./chat-stream-resume.js";
import { buildUserTurn, engineText } from "./chat-user-turn.js";
import { isInterruption, markInterrupted } from "./chat-interrupted.js";
import { showReconnecting, hideReconnecting, returnToComposer } from "./chat-connection-banner.js";

/**
 * @param {string} [presentation]
 * @param {{ displayText?: string, resumedFrom?: string }} [options] displayText: short text for the bubble while the engine gets the full prompt; resumedFrom: run continued by "Retomar" (EP-23.04)
 */
export async function sendChatMessage(presentation = "main", options = {}) {
  const P = state.P;
  if (!P) return;
  const chatId = cs.currentChatFile;
  if (isChatStreamingFor(P.slug, chatId)) return;
  const input = /** @type {HTMLInputElement} */ ($(chatPresentation(presentation).input));
  if (attachmentsBusy()) return showToast("Aguarde o envio dos anexos terminar.");
  const typed = input?.value ? input.value.trim() : "";
  if (!typed && !hasAttachments()) return;
  if (chatPresence().hasConflict()) showToast(CHAT_CONFLICT_MESSAGE, 6000); // warns only: sending is never blocked

  if (typed && !hasAttachments() && isWorkflowCommandText(typed)) {
    state.chatTurns.push({ role: "user", text: typed });
    clearChatDraft(P.slug);
    for (const id of [chatPresentation(presentation).input, "chatInput", "studioChatInput", "miniChatInput"]) {
      const el = /** @type {HTMLInputElement} */ ($(id));
      if (el) { el.value = ""; el.style.height = "auto"; }
    }
    renderChatHistory();
    return runChatWorkflowCommand(P.slug, typed);
  }

  const label = attachmentLabel();
  const text = [typed, label].filter(Boolean).join("\n\n");
  const promptText = (typed || "Analise os anexos.") + attachmentPrompt();
  clearChatAttachments();

  state.chatTurns.push(buildUserTurn(text, options.displayText));
  saveActiveChatState();
  clearChatDraft(P.slug);

  if (input) {
    input.value = "";
    input.style.height = "auto";
  }
  const studioInput = /** @type {HTMLInputElement} */ ($("studioChatInput"));
  if (studioInput && studioInput !== input) {
    studioInput.value = "";
    studioInput.style.height = "auto";
  }
  const miniInput = /** @type {HTMLInputElement} */ ($("miniChatInput"));
  if (miniInput && miniInput !== input) {
    miniInput.value = "";
    miniInput.style.height = "auto";
  }

  // MODO COMPARATIVO: dispara todos os motores selecionados em paralelo
  if (cs.currentEngine === "compare") return runComparison(P, chatId, promptText, input);

  // MODO INDIVIDUAL: motor único
  // Everything below uses what was captured at send time: the screen may move on while the answer arrives.
  const engine = cs.currentEngine;
  const assistantTurn = {
    role: "assistant",
    text: "",
    thinking: "",
    phase: "connecting",
    engine: engine,
    model: cs.engineSettings[engine]?.model,
    effort: cs.engineSettings[engine]?.effort,
    daiAgent: cs.activeDaiAgent || undefined,
  };
  state.chatTurns.push(assistantTurn);
  setChatStreaming(P.slug, chatId, true, engine);
  const releaseStreamingMark = markChatStreaming(P.slug, chatId); // a project switch now asks first
  setStreamingUI(true);
  setChatStatus(`Conectando com ${engine}...`);
  renderChatHistory();

  const ac = new AbortController();
  setChatAbortController(P.slug, chatId, engine, ac);

  try {
    const atelierCtx = getAtelierChatContext();
    if (atelierCtx) {
      await runAtelierAgentStream({
        slug: P.slug,
        protoId: atelierCtx.protoId,
        prompt: promptText,
        engine: engine,
        model: cs.engineSettings[engine]?.model,
        effort: cs.engineSettings[engine]?.effort,
        sessionId: getEngineSession(P.slug, chatId, engine),
        onSession: (id) => setEngineSession(P.slug, chatId, engine, id),
        signal: ac.signal,
        assistantTurn,
        onRender: () => renderChatHistory(),
        onReloadProto: () => atelierCtx.reload?.(),
        onFocusScreen: (id) => atelierCtx.focusScreen?.(id),
        onSendAnswer: (ans) => {
          const inp = $(chatPresentation(presentation).input) || (state.isStudioMode ? $("studioChatInput") : $("chatInput"));
          if (inp) {
            inp.value = ans;
            sendChatMessage(presentation);
          }
        },
        setStatus: (st) => setChatStatus(st),
      });
      return;
    }

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ac.signal,
      body: JSON.stringify({
        engine: engine,
        prompt: await wrapAtelierPrompt(promptText, { resumed: Boolean(getEngineSession(P.slug, chatId, engine)) }),
        slug: P.slug,
        sessionId: getEngineSession(P.slug, chatId, engine),
        history: state.chatTurns.slice(0, -2).map((t) => ({ role: t.role, text: engineText(t) })),
        model: cs.engineSettings[engine]?.model,
        effort: cs.engineSettings[engine]?.effort,
        daiAgent: cs.activeDaiAgent || undefined,
        resumedFrom: options.resumedFrom || undefined,
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw Object.assign(new Error(errJson.error || `HTTP ${res.status}`), { http: res.status, code: errJson.code });
    }

    let runId = "";
    await consumeChatStream({
      response: res,
      signal: ac.signal,
      onRun: (id) => { runId = id; },
      onReattach: (attempt) => {
        setChatStatus("Reconectando à resposta em andamento...");
        showReconnecting(attempt);
      },
      onReconnected: () => hideReconnecting(),
      onEvent: (data) => {
        try {
          if (data.sessionId && !data.hiaRoute) {
            setEngineSession(P.slug, chatId, engine, data.sessionId);
          }

          if (data.type === "text" && data.text) {
            assistantTurn.phase = "answering";
            assistantTurn.text += data.text;
            setChatStatus("Recebendo resposta...");
            scheduleChatRender();
          } else if (data.type === "thinking" && data.text) {
            assistantTurn.phase = "thinking";
            assistantTurn.thinking = (assistantTurn.thinking || "") + data.text;
            setChatStatus(hiaStatusFromThinking(data.text) || "Pensando (raciocínio interno)...");
            scheduleChatRender();
          } else if (data.type === "permission" || data.type === "permission_resolved") {
            applyPermissionEvent(assistantTurn, data);
            renderChatHistory(true);
          } else if (isInterruption(data)) {
            markInterrupted(assistantTurn, data, { runId, prompt: promptText });
            setChatStatus("Resposta interrompida: retome ou reenvie.");
            renderChatHistory();
          } else if (data.type === "error") {
            assistantTurn.errorInfo = errorInfoFrom(data);
            renderChatHistory();
          } else if (data.type === "done") {
            if (data.sessionId && !data.hiaRoute) {
              setEngineSession(P.slug, chatId, engine, data.sessionId);
            }
            applyHiaFeedback(assistantTurn, data, setChatStatus);
            // replaceText: the quality gate retried a bad answer; the streamed text is replaced by the retry's.
            if (data.fullText && (!assistantTurn.text || data.replaceText)) {
              assistantTurn.text = data.fullText;
            }
            if (document.body.classList.contains("studio-active") && window.reloadStudioIframe) setTimeout(window.reloadStudioIframe, 350);
          }
        } catch {}
      },
    });
  } catch (err) {
    if (err.name === "AbortError") {
      assistantTurn.text += `\n\n> *Resposta interrompida pelo usuário.*`;
    } else if (err.code === "host-restarting") {
      // EP-23.05: the engine host is draining for a restart. The message goes back to the composer, untouched.
      returnToComposer(state.chatTurns, assistantTurn, typed, input);
      showToast("O servidor está reiniciando; envie em instantes.", 6000);
    } else {
      assistantTurn.errorInfo = clientErrorInfo(err);
    }
  } finally {
    hideReconnecting();
    releaseStreamingMark();
    cancelChatRender(); // the synchronous redraw below replaces the one waiting for a frame
    setChatAbortController(P.slug, chatId, engine, null);
    setChatStreaming(P.slug, chatId, false);
    // Screen-level steps (buttons, status, focus, autosave) belong to the chat on screen. If the screen already
    // shows another project or conversation, touching them would unlock or save the wrong one.
    if (!isChatOrigin(P.slug, chatId)) return;
    setStreamingUI(false);
    const currentSId = getEngineSession(P.slug, chatId, engine);
    setChatStatus(currentSId ? `Sessão ativa (${engine}): ${currentSId.slice(0, 14)}...` : "");
    renderChatHistory();
    const targetInp = $(chatPresentation(presentation).input) || (state.isStudioMode ? $("studioChatInput") : $("chatInput"));
    if (targetInp) targetInp.focus();
    await applyAtelierReply(assistantTurn.text);
    await saveCurrentChat(true);
  }
}
