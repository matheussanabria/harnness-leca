// Live preview of the vertical as it will be seen (EP-37.07): the game cropped to the chosen width with its bars, and the
// facecam window with its shape and border, drawn from the editor video at the player time. The Reels interface (action
// column and caption, as in the template-instagram prototype of the Atelier) can be laid over it to see what it covers.
import { type RefObject, useEffect, useRef, useState } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import { facecamRects, gameRects } from "../../features/video/compose-preview.ts";
import { framePositionAt } from "../../features/video/crop-keys.ts";
import { facecamOf, viewOf } from "../../features/video/layout.ts";
import "./reels-preview.css";

const W = 360;
const H = 640;

interface Props {
  clip: Clip;
  timeMs: number;
  video: RefObject<HTMLVideoElement | null>;
}

export function ReelsPreview({ clip, timeMs, video }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [ready, setReady] = useState(false);
  const view = viewOf(clip);
  const cam = facecamOf(clip);
  const position = framePositionAt(clip, timeMs);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === screen.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void screen.current?.requestFullscreen?.();
  };

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const on = () => setReady(true);
    v.addEventListener("loadeddata", on);
    if (v.readyState >= 2) on();
    return () => v.removeEventListener("loadeddata", on);
  }, [video]);

  // Redraws on every player time change (timeMs) and when a setting of the clip changes.
  useEffect(() => {
    const v = video.current;
    const ctx = canvas.current?.getContext("2d");
    if (!v || !ctx || !v.videoWidth) return;
    const source = { w: v.videoWidth, h: v.videoHeight };
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const { from, to } = gameRects(view, position, source, { w: W, h: H });
    ctx.drawImage(v, from.x, from.y, from.w, from.h, to.x, to.y, to.w, to.h);
    if (!cam) return;
    const c = facecamRects(cam, source, { w: W, h: H });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(c.to.x, c.to.y, c.to.w, c.to.h, c.radius);
    ctx.clip();
    ctx.drawImage(v, c.from.x, c.from.y, c.from.w, c.from.h, c.to.x, c.to.y, c.to.w, c.to.h);
    ctx.restore();
    if (c.border > 0) {
      const half = c.border / 2;
      ctx.beginPath();
      ctx.roundRect(c.to.x + half, c.to.y + half, c.to.w - c.border, c.to.h - c.border, Math.max(0, c.radius - half));
      ctx.lineWidth = c.border;
      ctx.strokeStyle = cam.borderColor ?? "#ffffff";
      ctx.stroke();
    }
  }, [video, view, position, cam, timeMs, ready]);

  return (
    <figure className="vce-reels">
      <div className="vce-reels-screen" ref={screen}>
        <canvas
          ref={canvas}
          width={W}
          height={H}
          role="img"
          aria-label={`Prévia do vertical: ${Math.round(view * 100)}% da largura do jogo${cam ? " e facecam pequena" : ""}`}
        />
        {chrome && (
          <>
            <ul className="vce-reels-actions" aria-hidden="true">
              <li>
                <i className="fa-regular fa-heart" />
                6.002
              </li>
              <li>
                <i className="fa-regular fa-comment" />
                9.536
              </li>
              <li>
                <i className="fa-regular fa-paper-plane" />
                4.532
              </li>
              <li>
                <i className="fa-regular fa-bookmark" />
              </li>
              <li>
                <i className="fa-solid fa-ellipsis" />
              </li>
            </ul>
            <div className="vce-reels-info" aria-hidden="true">
              <div>
                <span className="vce-reels-avatar" />
                <strong>seu.canal</strong>
                <span className="vce-reels-follow">Seguir</span>
              </div>
              <p>{clip.title}</p>
            </div>
          </>
        )}
      </div>
      <figcaption>
        <button type="button" onClick={toggleFull} aria-pressed={full}>
          <i className={`fa-solid ${full ? "fa-compress" : "fa-expand"}`} aria-hidden="true" />{" "}
          {full ? "Sair da tela cheia" : "Tela cheia"}
        </button>
        <label className="vc-check">
          <input type="checkbox" checked={chrome} onChange={(e) => setChrome(e.target.checked)} />
          Mostrar a interface do Reels
        </label>
      </figcaption>
    </figure>
  );
}
