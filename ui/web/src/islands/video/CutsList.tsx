import { type RefObject, useEffect, useRef, useState } from "react";
import { clock, cutPoints, joinWindow } from "../../features/video/model.ts";
import type { VideoModel } from "./useVideo.ts";

/** Plays `start` to `end` seconds of a video element, then pauses. */
function playRange(video: HTMLVideoElement, start: number, end: number) {
  const stop = () => {
    if (video.currentTime >= end) {
      video.pause();
      video.removeEventListener("timeupdate", stop);
    }
  };
  video.removeEventListener("timeupdate", stop);
  video.currentTime = start;
  video.addEventListener("timeupdate", stop);
  void video.play();
}

/** Each stretch the cuts removed: hear the join in the finished video, or see what was taken out. */
export function CutsList({ m, finalVideo }: { m: VideoModel; finalVideo: RefObject<HTMLVideoElement | null> }) {
  const cuts = m.state?.cuts;
  const source = m.state?.sources[0];
  const [removed, setRemoved] = useState<{ n: number; start: number; end: number } | null>(null);
  const sourceVideo = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (removed && sourceVideo.current) playRange(sourceVideo.current, removed.start, removed.end);
  }, [removed]);

  if (!cuts || !source) return null;
  const points = cutPoints(cuts.keep, cuts.sourceDurationMs);
  if (!points.length) return null;
  return (
    <section className="vp-card">
      <h2>Cortes ({points.length})</h2>
      <p className="vp-mute">
        Ouvir a emenda toca 2,5 s antes e depois do ponto no vídeo final. Ver o que saiu toca o trecho removido da
        gravação.
      </p>
      {removed && (
        // biome-ignore lint/a11y/useMediaCaption: the recording is shown as it was made
        <video
          ref={sourceVideo}
          className="vp-source"
          src={m.api.sourceUrl(m.videoId, source.replace("bruto/", ""))}
          controls
          preload="metadata"
          aria-label={`Trecho removido ${removed.n}`}
        />
      )}
      <ul className="vp-cuts">
        {points.map((p) => (
          <li key={p.n}>
            <span>
              {p.n}. Saiu {clock(p.from)} a {clock(p.to)} ({Math.round((p.to - p.from) / 100) / 10} s)
            </span>
            <span className="vp-row">
              <button
                type="button"
                disabled={!finalVideo.current}
                onClick={() => {
                  const v = finalVideo.current;
                  if (!v) return;
                  const w = joinWindow(p.joinAt, cuts.outputMs);
                  v.scrollIntoView({ block: "nearest" });
                  playRange(v, w.start, w.end);
                }}
              >
                <i className="fa-solid fa-play" aria-hidden="true" /> Ouvir a emenda
              </button>
              <button type="button" onClick={() => setRemoved({ n: p.n, start: p.from / 1000, end: p.to / 1000 })}>
                <i className="fa-solid fa-scissors" aria-hidden="true" /> Ver o que saiu
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
