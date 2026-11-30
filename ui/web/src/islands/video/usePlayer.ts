// Player of the "Recortes" step: a real <video> read through range requests, with a preview limited to one clip.
import { useCallback, useEffect, useRef, useState } from "react";

export interface Preview {
  id: string;
  startMs: number;
  endMs: number;
}

export function usePlayer(onPreviewEnd: () => void) {
  const ref = useRef<HTMLVideoElement>(null);
  const [timeMs, setTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const previewRef = useRef<Preview | null>(null);
  const endRef = useRef(onPreviewEnd);
  endRef.current = onPreviewEnd;

  const setPreviewBoth = useCallback((next: Preview | null) => {
    previewRef.current = next;
    setPreview(next);
  }, []);

  const seek = useCallback(
    (ms: number, keepPreview = false) => {
      const v = ref.current;
      const clamped = Math.max(0, ms);
      if (v) v.currentTime = clamped / 1000;
      setTimeMs(clamped);
      if (!keepPreview) setPreviewBoth(null);
    },
    [setPreviewBoth],
  );

  const toggle = useCallback(() => {
    const v = ref.current;
    if (!v) return;
    const p = previewRef.current;
    if (v.paused) {
      if (p && v.currentTime * 1000 >= p.endMs - 50) v.currentTime = p.startMs / 1000;
      void v.play().catch(() => setFailed(true));
    } else v.pause();
  }, []);

  const startPreview = useCallback(
    (next: Preview) => {
      setPreviewBoth(next);
      seek(next.startMs, true);
      void ref.current?.play().catch(() => setFailed(true));
    },
    [seek, setPreviewBoth],
  );

  const stopPreview = useCallback(() => {
    ref.current?.pause();
    setPreviewBoth(null);
  }, [setPreviewBoth]);

  // While playing, read the clock every frame so a preview stops right at the end of its clip.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const v = ref.current;
      if (v) {
        const now = v.currentTime * 1000;
        setTimeMs(now);
        const p = previewRef.current;
        if (p && now >= p.endMs) {
          v.pause();
          v.currentTime = p.endMs / 1000;
          setTimeMs(p.endMs);
          endRef.current();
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
    onLoadedMetadata: () => setDurationMs((ref.current?.duration ?? 0) * 1000),
    onError: () => setFailed(true),
  };
  return { bind, timeMs, durationMs, playing, failed, preview, seek, toggle, startPreview, stopPreview };
}
export type Player = ReturnType<typeof usePlayer>;
