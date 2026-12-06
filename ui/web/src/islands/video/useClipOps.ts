// What the person can do on the clip list: mark, create from words, edit, nudge, preview, accept, discard.
import { useState } from "react";
import {
  acceptSuggested,
  type Clip,
  clipFromWords,
  discardClip,
  type Edge,
  newManualClip,
  nudge,
  secondsText,
  snapEdge,
  snapToWords,
  sortClips,
  stamp,
} from "../../features/video/clips-model.ts";
import { afterLimit, wordsForSnap } from "../../features/video/partial-model.ts";
import type { ClipsData } from "./useClips.ts";
import type { Player } from "./usePlayer.ts";

export type Tone = "" | "ok" | "warn" | "bad";
export type Say = (text: string, tone?: Tone) => void;

interface Args {
  data: ClipsData;
  player: Player;
  totalMs: number;
  say: Say;
  centerOn: (ms: number) => void;
}

const focusList = () =>
  window.setTimeout(() => document.getElementById("vc-list-title")?.focus({ preventScroll: true }), 0);

export function useClipOps({ data, player, totalMs, say, centerOn }: Args) {
  const { items, words, limitMs, setItems } = data;
  const [mark, setMark] = useState<number | null>(null);
  const [marginMs, setMarginMs] = useState(300);
  const limit = totalMs > 0 ? totalMs : Number.POSITIVE_INFINITY;
  const numberOf = (id: string) => items.findIndex((c) => c.id === id) + 1;

  const add = (startMs: number, endMs: number, how: string) => {
    const clip = newManualClip(items, startMs, Math.min(endMs, limit));
    if (!clip) return say("O fim precisa vir pelo menos 1 s depois do início.", "bad");
    setItems((list) => [...list, clip]);
    setMark(null);
    const n = sortClips([...items, clip]).findIndex((c) => c.id === clip.id) + 1;
    say(
      `Recorte ${n} criado (${how}): ${stamp(clip.startMs)} a ${stamp(clip.endMs)}, ${secondsText(clip.endMs - clip.startMs)}.`,
      "ok",
    );
  };

  const fromWords = (i: number, j: number, how: string) => {
    const span = clipFromWords(i, j, words, marginMs, limit);
    if (span) add(span.startMs, span.endMs, how);
  };

  const markIn = () => {
    const snap = snapToWords(player.timeMs, wordsForSnap(words, player.timeMs, limitMs), marginMs, 1000, "start");
    setMark(snap.ms);
    const where = `Início em ${stamp(snap.ms)}`;
    if (snap.index === null)
      say(
        `${afterLimit(player.timeMs, limitMs) ? "Depois do limite transcrito" : `Sem fala perto de ${stamp(player.timeMs)}`}: mantive o tempo do player. ${where}. Falta marcar o fim.`,
        "warn",
      );
    else
      say(
        `${where} (encaixado na palavra “${words[snap.index]?.text}” com folga de ${(marginMs / 1000).toFixed(1).replace(".", ",")} s). Falta marcar o fim.`,
        "ok",
      );
  };

  const markOut = () => {
    if (mark === null) return say("Marque o início primeiro (tecla I).", "warn");
    const snap = snapToWords(player.timeMs, wordsForSnap(words, player.timeMs, limitMs), marginMs, 1000, "end");
    add(mark, snap.ms, snap.index === null ? "fim no tempo do player" : "fim encaixado na palavra");
  };

  const patch = (id: string, change: Partial<Clip>) =>
    setItems((list) => list.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const remove = (id: string) => {
    const n = numberOf(id);
    if (player.preview?.id === id) player.stopPreview();
    setItems((list) => discardClip(list, id));
    say(`Recorte ${n} removido. Restam ${items.length - 1}.`, "warn");
    focusList();
  };

  const accept = (id: string) => {
    setItems((list) => acceptSuggested(list, id));
    say("Sugestão aceita: virou um recorte da lista, com o selo “Sugerido, aceito”.", "ok");
    focusList();
  };

  const discard = (id: string) => {
    setItems((list) => discardClip(list, id));
    say(`Sugestão descartada. A lista segue com ${items.length - 1} recorte${items.length === 2 ? "" : "s"}.`, "warn");
    focusList();
  };

  const move = (id: string, edge: Edge, deltaMs: number) => {
    const clip = items.find((c) => c.id === id);
    if (!clip) return;
    const next = nudge(clip, edge, deltaMs, limit);
    patch(id, { startMs: next.startMs, endMs: next.endMs });
    centerOn((next.startMs + next.endMs) / 2);
    say(
      `Recorte ${numberOf(id)}: ${stamp(next.startMs)} a ${stamp(next.endMs)}, ${secondsText(next.endMs - next.startMs)}.`,
    );
  };

  const snap = (id: string, edge: Edge) => {
    const clip = items.find((c) => c.id === id);
    const next = clip && snapEdge(clip, edge, words, marginMs, limit);
    if (!clip || !next) return say("Sem palavra a menos de 1 s: o limite ficou onde estava.", "warn");
    patch(id, { startMs: next.startMs, endMs: next.endMs });
    say(
      `Recorte ${numberOf(id)}: ${stamp(next.startMs)} a ${stamp(next.endMs)}, ${secondsText(next.endMs - next.startMs)}.`,
    );
  };

  const preview = (id: string) => {
    const clip = items.find((c) => c.id === id);
    if (!clip) return;
    centerOn((clip.startMs + clip.endMs) / 2);
    player.startPreview({ id, startMs: clip.startMs, endMs: clip.endMs });
    say(`Pré-visualizando só o Recorte ${numberOf(id)}.`);
  };

  return {
    mark,
    cancelMark: () => {
      setMark(null);
      say("Marcação cancelada.");
    },
    marginMs,
    setMarginMs,
    markIn,
    markOut,
    add,
    fromWords,
    patch,
    remove,
    accept,
    discard,
    move,
    snap,
    preview,
  };
}
export type ClipOps = ReturnType<typeof useClipOps>;
