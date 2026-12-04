// @ts-check
// Ditado por voz no campo de mensagem do chat (EP-31 melhorias): o texto falado aparece no campo enquanto a pessoa fala.
// Usa o reconhecimento de voz do navegador (pt-BR); nada é enviado ao servidor do Harness.
import { $, showToast } from "../shared/dom.js";

/** Joins the text before the caret, the spoken text and the text after the caret with single spaces. */
export function insertDictation(before, spoken, after) {
  const said = String(spoken || "").trim();
  if (!said) return `${before}${after}`;
  const head = before && !/\s$/.test(before) ? `${before} ` : before;
  const tail = after && !/^\s/.test(after) ? ` ${after}` : after;
  return `${head}${said}${tail}`;
}

/** @typedef {{ rec: any, input: HTMLTextAreaElement, button: HTMLElement, before: string, after: string, from: number, written: string, wanted: boolean }} Session */
/** @type {Session | null} */
let session = null;

const Recognition = () => {
  const w = /** @type {any} */ (window);
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

function paint(button, on) {
  button.classList.toggle("recording", on);
  button.setAttribute("aria-pressed", on ? "true" : "false");
  button.title = on ? "Parar o ditado" : "Ditar mensagem";
  button.innerHTML = `<i class="fa-solid ${on ? "fa-stop" : "fa-microphone-lines"}"></i>`;
}

function write(s, spoken) {
  s.written = insertDictation(s.before, spoken, s.after);
  s.input.value = s.written;
  const caret = s.written.length - s.after.length;
  s.input.setSelectionRange(caret, caret);
  s.input.dispatchEvent(new Event("input", { bubbles: true })); // lets the composer resize itself
}

function onResult(s, ev) {
  // The field changed under us (the user typed, edited or sent the message): start again from what is there now.
  if (s.input.value !== s.written) {
    s.before = s.input.value;
    s.after = "";
    s.written = s.before;
    let k = 0;
    while (k < ev.results.length && ev.results[k].isFinal) k++;
    s.from = k;
  }
  let said = "";
  for (let i = s.from; i < ev.results.length; i++) said += ev.results[i][0].transcript;
  write(s, said);
}

export function stopChatDictation() {
  if (!session) return;
  const s = session;
  session = null;
  s.wanted = false;
  try {
    s.rec.stop();
  } catch {}
  paint(s.button, false);
}

/**
 * Starts or stops dictation into a composer field.
 * @param {string} inputId
 * @param {HTMLElement} button
 */
export function toggleChatDictation(inputId, button) {
  if (session && session.button === button) return stopChatDictation();
  stopChatDictation();
  const SR = Recognition();
  const input = /** @type {HTMLTextAreaElement | null} */ ($(inputId));
  if (!SR || !input) return showToast("Ditado indisponível: use o Chrome ou o Edge.");
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  /** @type {Session} */
  const s = { rec: new SR(), input, button, before: input.value.slice(0, start), after: input.value.slice(end), from: 0, written: input.value, wanted: true };
  s.rec.lang = "pt-BR";
  s.rec.continuous = true;
  s.rec.interimResults = true;
  s.rec.onresult = (ev) => onResult(s, ev);
  s.rec.onerror = (ev) => {
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      showToast("Permissão de microfone negada.");
      stopChatDictation();
    } else if (ev.error === "network") {
      showToast("Ditado sem conexão com o serviço de voz do navegador.");
      stopChatDictation();
    }
  };
  // The browser ends a continuous session after a long silence: keep listening until the person stops it.
  s.rec.onend = () => {
    if (!s.wanted || session !== s) return;
    s.before = s.input.value.slice(0, s.input.selectionStart ?? s.input.value.length);
    s.after = s.input.value.slice(s.input.selectionEnd ?? s.input.value.length);
    s.written = s.input.value;
    s.from = 0;
    try {
      s.rec.start();
    } catch {
      stopChatDictation();
    }
  };
  try {
    s.rec.start();
  } catch {
    return showToast("Não foi possível iniciar o ditado.");
  }
  session = s;
  paint(button, true);
  input.focus();
}
