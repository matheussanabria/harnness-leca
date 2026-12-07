// Live preview of the vertical as it will be seen (EP-37.07): the game cropped to the chosen width with its bars, and the
// facecam window with its shape and border, drawn from the editor video at the player time. The Reels interface (action
// column and caption, as in the template-instagram prototype of the Atelier) can be laid over it to see what it covers.
import { type RefObject, useEffect, useRef, useState } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import { framePositionAt } from "../../features/video/crop-keys.ts";
import { facecamOf, viewOf } from "../../features/video/layout.ts";
import { drawVertical } from "./draw-vertical.ts";
import { InstagramSim } from "./InstagramSim.tsx";
import "./reels-preview.css";
import "./instagram-sim.css";

const W = 360;
const H = 640;

interface Props {
  clip: Clip;
  timeMs: number;
  video: RefObject<HTMLVideoElement | null>;
}

export function ReelsPreview({ clip, timeMs, video }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sim, setSim] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [ready, setReady] = useState(false);
  const view = viewOf(clip);
  const cam = facecamOf(clip);
  const position = framePositionAt(clip, timeMs);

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
    const ctx = canvas.current?.getContext("2d");
    if (ctx && video.current) drawVertical(ctx, video.current, { view, position, cam });
  }, [video, view, position, cam, timeMs, ready]);

  return (
    <figure className="vce-reels">
      <div className="vce-reels-screen">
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
        <button type="button" onClick={() => setSim(true)}>
          <i className="fa-solid fa-mobile-screen" aria-hidden="true" /> Simular no Instagram
        </button>
        <label className="vc-check">
          <input type="checkbox" checked={chrome} onChange={(e) => setChrome(e.target.checked)} />
          Mostrar a interface do Reels
        </label>
      </figcaption>
      {sim && (
        <InstagramSim
          clip={clip}
          comp={{ view, position, cam }}
          video={video.current}
          timeMs={timeMs}
          onClose={() => setSim(false)}
        />
      )}
    </figure>
  );
}
