// The editor's modal surfaces (import, briefing, hook variations, feed preview), split out of CarouselEditor (EP-26.05) so the shell
// stays small. Only one dialog is open at a time; every change still goes through `repaint`.
import { useCallback, useRef } from "react";
import { type Briefing, skeletonRoteiro } from "../../features/carousel/briefing.ts";
import * as cmd from "../../features/carousel/commands.ts";
import { coversFromAngles, coversPrompt, removeCover, useCover } from "../../features/carousel/covers.ts";
import { normalize } from "../../features/carousel/normalize.ts";
import { addPublication, removePublication } from "../../features/carousel/results.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { BriefingDialog } from "./BriefingDialog.tsx";
import { CoverDialog } from "./CoverDialog.tsx";
import { FeedPreview } from "./FeedPreview.tsx";
import { ImportDialog } from "./ImportDialog.tsx";
import { ResultsDialog } from "./ResultsDialog.tsx";
import { CHAT_PREFILL_EVENT } from "./useReview.ts";

export type EditorDialog = "import" | "briefing" | "capas" | "resultados" | null;

interface Props {
  data: CarouselData;
  open: EditorDialog;
  onClose: () => void;
  repaint: (next: CarouselData, options?: { index?: number }) => void;
  feed: string[] | null;
  onFeedClose: () => void;
  caption: string;
  onNotice: (message: string) => void;
  /** The project's other carousels, as saved. */
  loadOthers: () => Promise<CarouselData[]>;
}

export function EditorDialogs(props: Props) {
  const { data, open, onClose, repaint, feed, onFeedClose, caption, onNotice, loadOthers } = props;
  // The open carousel enters the comparison as it is on screen, even before the autosave; a new entry reloads it.
  const loadProject = useCallback(async () => [data, ...(await loadOthers())], [data, loadOthers]);
  const savedBriefing = useRef<Briefing | undefined>(undefined);
  return (
    <>
      <ImportDialog open={open === "import"} onClose={onClose} onImport={(next) => repaint(next, { index: 0 })} />
      <BriefingDialog
        open={open === "briefing"}
        briefing={data.meta.briefing}
        onClose={onClose}
        onSave={(b) => {
          savedBriefing.current = b;
          repaint(cmd.setBriefing(data, b));
        }}
        onSkeleton={(id) => {
          // onSave ran just before with the same render's `data`, so the briefing is reapplied here.
          const roteiro = skeletonRoteiro(id);
          if (!roteiro) return;
          const slides = cmd.replaceSlides(data, normalize({ meta: data.meta, ...roteiro }));
          repaint(cmd.setBriefing(slides, savedBriefing.current), { index: 0 });
        }}
      />
      <CoverDialog
        open={open === "capas"}
        data={data}
        onClose={onClose}
        onUse={(id) => repaint(useCover(data, id))}
        onRemove={(id) => repaint(removeCover(data, id))}
        onFromAngles={(ids) => repaint(coversFromAngles(data, ids))}
        onAskChat={(ids) => {
          window.dispatchEvent(new CustomEvent(CHAT_PREFILL_EVENT, { detail: { text: coversPrompt(ids) } }));
          onNotice("Pedido de variações colocado no chat. Confira e envie.");
        }}
      />
      <ResultsDialog
        open={open === "resultados"}
        data={data}
        onClose={onClose}
        onSave={(entry) => repaint(addPublication(data, entry))}
        onRemove={(id) => repaint(removePublication(data, id))}
        loadProject={loadProject}
      />
      <FeedPreview images={feed} handle={data.meta.handle} caption={caption} onClose={onFeedClose} />
    </>
  );
}
