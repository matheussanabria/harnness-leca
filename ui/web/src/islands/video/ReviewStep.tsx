import { useRef, useState } from "react";
import { canApprove, ITEM_NAMES, VERDICTS } from "../../features/video/model.ts";
import { CutsList } from "./CutsList.tsx";
import type { VideoModel } from "./useVideo.ts";

const ICONS = { ok: "fa-circle-check", warn: "fa-triangle-exclamation", fail: "fa-circle-xmark" } as const;
const WORDS = { ok: "ok", warn: "atenção", fail: "falha" } as const;

export function ReviewStep({ m }: { m: VideoModel }) {
  const { state } = m;
  const [watched, setWatched] = useState(false);
  const [done, setDone] = useState("");
  const finalVideo = useRef<HTMLVideoElement>(null);
  if (!state?.output) return null;
  const output = state.output;
  const name = output.replace("saida/", "");
  const check = state.check;
  const url = (file: string) => m.api.fileUrl(m.videoId, file);
  const approve = async () => {
    try {
      await m.api.approve(m.videoId, output);
      setDone("Aprovado. Nada foi publicado: o arquivo está na pasta saida do vídeo.");
      await m.refreshState();
    } catch (e) {
      m.fail(e);
    }
  };
  return (
    <div className="vp-work">
      {/* biome-ignore lint/a11y/useMediaCaption: the captions are burned into the picture by the render */}
      <video
        ref={finalVideo}
        className="vp-phone"
        src={url(name)}
        controls
        preload="metadata"
        aria-label="Vídeo renderizado"
      />
      <div className="vp-stack">
        <section className="vp-card">
          <h2>{check ? (VERDICTS[check.status] ?? "Conferência") : "Este vídeo ainda não foi conferido"}</h2>
          {check && (
            <table>
              <tbody>
                {check.items.map((i) => (
                  <tr key={i.id}>
                    <td>{ITEM_NAMES[i.id] ?? i.id}</td>
                    <td className={`vp-${i.status}`}>
                      <i className={`fa-solid ${ICONS[i.status]}`} aria-hidden="true" /> {WORDS[i.status]}
                    </td>
                    <td>{i.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <CutsList m={m} finalVideo={finalVideo} />
        {check && (
          <section className="vp-card">
            <h2>Folha de contato</h2>
            <img
              className="vp-sheet"
              src={url(name.replace("final", "folha-contato").replace(".mp4", ".jpg"))}
              alt="Quadros de amostra do vídeo"
            />
          </section>
        )}
        <section className="vp-card">
          <div className="vp-row">
            <label>
              <input
                type="checkbox"
                checked={watched}
                disabled={state.approved}
                onChange={(e) => setWatched(e.target.checked)}
              />{" "}
              Assisti ao vídeo inteiro
            </label>
            <button
              type="button"
              className="vp-primary"
              disabled={!canApprove(check?.status, watched, state.approved)}
              onClick={() => void approve()}
            >
              <i className="fa-solid fa-check" aria-hidden="true" /> Aprovar vídeo
            </button>
            <a className="vp-btn" href={url(name)} download>
              <i className="fa-solid fa-download" aria-hidden="true" /> Baixar MP4
            </a>
          </div>
          <p className="vp-mute" aria-live="polite">
            {state.approved
              ? "Aprovado. A aprovação vale só para este arquivo."
              : done || "A aprovação vale só para este arquivo. Um novo render pede nova aprovação."}
          </p>
        </section>
      </div>
    </div>
  );
}
