import { shortSha } from "../../features/video/import-model.ts";
import type { VideoModel } from "./useVideo.ts";

/** Result of an import in the transcribe step: link or copy done, then "Verificado" when the hash ends. */
export function ImportResult({ m, onGo }: { m: VideoModel; onGo: () => void }) {
  const origin = m.state?.origin;
  if (!origin) return null;
  const link = origin.method === "hardlink";
  const verified = origin.sha256 !== null;
  const title = verified ? "Verificado" : link ? "Importado como link, sem cópia" : "Importado por cópia";
  return (
    <section className="vp-card" aria-live="polite" aria-labelledby="vp-import-result">
      <h2 id="vp-import-result">
        <i className={`fa-solid ${verified ? "fa-shield-halved" : "fa-circle-check"} vp-ok`} aria-hidden="true" />{" "}
        {title}
      </h2>
      <p className="vp-mute">
        {origin.name} importado {link ? "como link" : "por cópia"}.{" "}
        {origin.sha256 && (
          <>
            sha256: <code>{shortSha(origin.sha256)}</code>
          </>
        )}
      </p>
      {!verified && (
        <p className="vp-mute">
          <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> Calculando a verificação (sha256)... a
          transcrição já pode começar.
        </p>
      )}
      <button type="button" className="vp-primary" onClick={onGo}>
        Ir para Transcrever
      </button>
    </section>
  );
}
