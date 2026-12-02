// Player of one open clip card (EP-37.02): its own <video>, loaded only while the card is open, limited to the clip.
import { useCallback, useEffect, useRef, useState } from "react";

export const SPEEDS = [0.75, 1, 1.5, 2] as const;

/** `clip` is the stretch that "Tocar recorte" plays; the video itself can seek anywhere. */
export function useEditorPlayer(clip: { startMs: number; endMs: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [timeMs, setTimeMs] = useState(clip.startMs);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [speed, setSpeedState] = useState<number>(1);
  const stopAt = useRef<number | null>(null);

  const seek = useCallback((ms: number) => {
    const v = ref.current;
    const at = Math.max(0, ms);
    if (v) v.currentTime = at / 1000;
    setTimeMs(at);
  }, []);

  const toggle = useCallback(() => {
    const v = ref.current;
    if (!v) return;
    if (!v.paused) return v.pause();
    stopAt.current = null;
    void v.play().catch(() => setFailed(true));
  }, []);

  /** Plays from the start of the clip and stops at its end. */
  const playClip = useCallback(() => {
    const v = ref.current;
    if (!v) return;
    stopAt.current = clip.endMs;
    v.currentTime = clip.startMs / 1000;
    setTimeMs(clip.startMs);
    void v.play().catch(() => setFailed(true));
  }, [clip.startMs, clip.endMs]);

  const setSpeed = useCallback((rate: number) => {
    setSpeedState(rate);
    if (ref.current) ref.current.playbackRate = rate;
  }, []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const v = ref.current;
      if (v) {
        const now = v.currentTime * 1000;
        setTimeMs(now);
        if (stopAt.current !== null && now >= stopAt.current) {
          v.pause();
          stopAt.current = null;
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const bind = {
    ref,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onSeeked: () => setTimeMs((ref.current?.currentTime ?? 0) * 1000),
    onLoadedMetadata: () => {
      const v = ref.current;
      if (!v) return;
      v.playbackRate = speed;
      v.currentTime = clip.startMs / 1000;
    },
    onError: () => setFailed(true),
  };
  return { bind, timeMs, playing, failed, speed, setSpeed, seek, toggle, playClip };
}
export type EditorPlayer = ReturnType<typeof useEditorPlayer>;
