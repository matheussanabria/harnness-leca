// Entry to marking while the transcription runs (EP-28.11): locked until the first window of text is ready. The screen
// never changes by itself.
import { shortTime } from "../../features/video/partial-model.ts";

export function EarlyMarkCard({ limitMs, onOpen }: { limitMs: number | null; onOpen: () => void }) {
  const ready = limitMs !== null && limitMs > 0;
  return (
    <section className="vp-card" aria-live="polite">
      <h2>
        <i className={`fa-solid ${ready ? "fa-circle-check" : "fa-hourglass-half"}`} aria-hidden="true" />{" "}
        {ready ? `Texto pronto até ${shortTime(limitMs)}` : "A primeira janela ainda não ficou pronta"}
      </h2>
      <p className="vp-mute">
        {ready
          ? "Você pode marcar recortes na parte pronta enquanto o restante é transcrito."
          : "Quando os primeiros 10 min de texto estiverem prontos, o botão abaixo libera. A tela não muda sozinha."}
      </p>
      <button type="button" className="vp-primary" disabled={!ready} onClick={onOpen}>
        <i className="fa-solid fa-scissors" aria-hidden="true" /> Marcar recortes agora
      </button>
    </section>
  );
}
