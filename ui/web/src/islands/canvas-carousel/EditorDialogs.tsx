// The editor's modal surfaces (import, briefing, feed preview), split out of CarouselEditor (EP-26.05) so the shell
// stays small. Only one dialog is open at a time; every change still goes through `repaint`.
import { useRef } from "react";
import { type Briefing, skeletonRoteiro } from "../../features/carousel/briefing.ts";
import * as cmd from "../../features/carousel/commands.ts";
import { normalize } from "../../features/carousel/normalize.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { BriefingDialog } from "./BriefingDialog.tsx";
import { FeedPreview } from "./FeedPreview.tsx";
import { ImportDialog } from "./ImportDialog.tsx";

export type EditorDialog = "import" | "briefing" | null;

interface Props {
  data: CarouselData;
  open: EditorDialog;
  onClose: () => void;
  repaint: (next: CarouselData, options?: { index?: number }) => void;
  feed: string[] | null;
  onFeedClose: () => void;
  caption: string;
}

export function EditorDialogs({ data, open, onClose, repaint, feed, onFeedClose, caption }: Props) {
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
      <FeedPreview images={feed} handle={data.meta.handle} caption={caption} onClose={onFeedClose} />
    </>
  );
}
