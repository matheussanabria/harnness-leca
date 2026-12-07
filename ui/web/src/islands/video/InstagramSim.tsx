// Simulation of the clip posted on Instagram Reels (EP-37.09), after the template-instagram prototype of the Atelier:
// side menu, the 9:16 reel in the middle at its real proportion, the actions beside it and the arrows. It opens over the
// whole screen; Esc or the close button leaves. A click on the reel plays or pauses, looping inside the clip.
import { useEffect, useRef } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import { type Composition, drawVertical } from "./draw-vertical.ts";

interface Props {
  clip: Clip;
  comp: Composition;
  video: HTMLVideoElement | null;
  timeMs: number;
  onClose: () => void;
}

const MENU = [
  "fa-solid fa-house",
  "fa-solid fa-circle-play",
  "fa-regular fa-paper-plane",
  "fa-solid fa-magnifying-glass",
];
const ACTIONS = [
  { icon: "fa-regular fa-heart", text: "6.002" },
  { icon: "fa-regular fa-comment", text: "9.536" },
  { icon: "fa-solid fa-retweet", text: "202" },
  { icon: "fa-regular fa-paper-plane", text: "4.532" },
  { icon: "fa-regular fa-bookmark", text: "" },
  { icon: "fa-solid fa-ellipsis", text: "" },
];

export function InstagramSim({ clip, comp, video, timeMs, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const el = root.current;
    el?.requestFullscreen?.().catch(() => {});
    el?.focus();
    let entered = false;
    const onChange = () => {
      if (document.fullscreenElement) entered = true;
      else if (entered) close.current();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);

  // Every render follows the player time, so the reel plays along with the editor video.
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx && video) drawVertical(ctx, video, comp);
    if (video && !video.paused && timeMs >= clip.endMs) video.currentTime = clip.startMs / 1000;
  });

  const toggle = () => {
    if (!video) return;
    if (!video.paused) return video.pause();
    const now = video.currentTime * 1000;
    if (now < clip.startMs || now >= clip.endMs) video.currentTime = clip.startMs / 1000;
    void video.play().catch(() => {});
  };

  return (
    <div
      ref={root}
      className="ig-sim"
      role="dialog"
      aria-modal="true"
      aria-label="Simulação no Instagram"
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <nav className="ig-sim-nav" aria-hidden="true">
        <i className="fa-solid fa-camera-retro" />
        <span>
          {MENU.map((m) => (
            <i key={m} className={m} />
          ))}
          <b className="ig-sim-avatar" />
        </span>
        <i className="fa-solid fa-bars" />
      </nav>
      <div className="ig-sim-stage">
        <button type="button" className="ig-sim-reel" onClick={toggle} aria-label="Tocar ou pausar o reel">
          <canvas ref={canvas} width={540} height={960} />
          <span className="ig-sim-info">
            <span className="ig-sim-who">
              <b className="ig-sim-avatar" />
              <strong>seu.canal</strong>
              <em>Seguir</em>
            </span>
            <span className="ig-sim-caption">{clip.title}</span>
          </span>
        </button>
        <ul className="ig-sim-actions" aria-hidden="true">
          {ACTIONS.map((a) => (
            <li key={a.icon}>
              <i className={a.icon} />
              {a.text}
            </li>
          ))}
        </ul>
      </div>
      <div className="ig-sim-side">
        <button type="button" className="ig-sim-round ig-sim-close" onClick={onClose} aria-label="Fechar a simulação">
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
        <span className="ig-sim-round" aria-hidden="true">
          <i className="fa-solid fa-chevron-up" />
        </span>
        <span className="ig-sim-round" aria-hidden="true">
          <i className="fa-solid fa-chevron-down" />
        </span>
      </div>
    </div>
  );
}
