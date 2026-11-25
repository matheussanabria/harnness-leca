// Carousel editor shell: loads the board, wires the bar, the slide track, the format bar, the side panel, the
// dialogs, the chat bridge and the exports. Every change goes through the pure commands and `doc.apply`.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CarouselApi } from "../../features/carousel/api.ts";
import { applyBrand, brandFromProfile } from "../../features/carousel/brand.ts";
import * as cmd from "../../features/carousel/commands.ts";
import { loadSlideFonts } from "../../features/carousel/exportPng.ts";
import { esc, htmlToText, sanitizeHtml } from "../../features/carousel/sanitize.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { type EditorDialog, EditorDialogs } from "./EditorDialogs.tsx";
import { type FormatAction, FormatBar } from "./FormatBar.tsx";
import { ProfileSection } from "./ProfileSection.tsx";
import { ReviewPanel } from "./ReviewPanel.tsx";
import { ConflictBanner } from "./SaveStatus.tsx";
import { SidePanel } from "./SidePanel.tsx";
import { type FieldTarget, SlideTrack } from "./SlideTrack.tsx";
import { Toolbar, type ToolbarActions } from "./Toolbar.tsx";
import { useBusinessProfile } from "./useBusinessProfile.ts";
import { useCarouselChat } from "./useCarouselChat.ts";
import { useCarouselDoc } from "./useCarouselDoc.ts";
import { shrinkImage, useExport } from "./useExport.ts";
import { useReview } from "./useReview.ts";

export function CarouselEditor({ api, id }: { api: CarouselApi; id: string }) {
  const doc = useCarouselDoc(api, id);
  const business = useBusinessProfile(api);
  const [field, setField] = useState<FieldTarget | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dialog, setDialog] = useState<EditorDialog>(null);
  const [reviewOpen, setReviewOpen] = useState(false); // shares the right column with the edit panel
  const root = useRef<HTMLDivElement>(null);
  const [feed, setFeed] = useState<string[] | null>(null);
  const [quality, setQuality] = useState(2);
  const [notice, setNotice] = useState("");
  const typing = useRef(-1);
  const title = doc.load.status === "ready" ? doc.load.title : "carrossel";
  const assetUrl = useCallback((file: string) => api.assetUrl(id, file), [api, id]);
  const render = useMemo(() => ({ assetUrl }), [assetUrl]);
  const exporter = useExport(title, render, setNotice);
  const { data, index, apply } = doc;

  useEffect(
    () =>
      void loadSlideFonts().catch(() =>
        setNotice("Fontes dos slides não carregaram; o PNG pode sair com outra fonte."),
      ),
    [],
  );
  // Clears the typing guard after the cards skipped their repaint for this render.
  useEffect(() => {
    typing.current = -1;
  });

  const repaint = useCallback(
    (next: CarouselData, options?: { index?: number; coalesce?: string }) => {
      typing.current = -1;
      apply(next, options);
    },
    [apply],
  );

  useCarouselChat({
    boardId: id,
    title,
    data: data ?? ({ schema: "carousel@1", meta: {}, slides: [] } as unknown as CarouselData),
    index,
    profile: business.summary,
    applyExternal: (next) => {
      repaint(next, { index: 0 });
      setNotice("Carrossel atualizado pelo chat.");
    },
    onError: setNotice,
  });

  const review = useReview(data, business.profile, root);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("[data-campo],input,textarea,select,dialog")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? doc.redo() : doc.undo();
      } else if (e.key === "ArrowLeft") doc.setIndex(index - 1);
      else if (e.key === "ArrowRight") doc.setIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, index]);

  if (doc.load.status === "loading")
    return (
      <div className="carousel-empty">
        <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> Carregando o carrossel...
      </div>
    );
  if (doc.load.status === "error" || !data) {
    const message = doc.load.status === "error" ? doc.load.message : "";
    return (
      <div className="carousel-empty" role="alert">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {message}{" "}
        <button type="button" className="carousel-btn" onClick={doc.reload}>
          Tentar de novo
        </button>
      </div>
    );
  }

  const slide = data.slides[index] ?? data.slides[0];
  const onFieldInput = (t: FieldTarget) => {
    typing.current = t.index;
    apply(cmd.setField(data, t.index, t.path, t.el.innerHTML), { coalesce: `${t.index}:${t.path}`, index: t.index });
  };
  const onFormat = (t: FieldTarget, action: FormatAction) => {
    const f = t.path as "titulo" | "texto";
    if (action.kind === "inline") {
      typing.current = t.index;
      apply(cmd.setField(data, t.index, t.path, t.el.innerHTML));
      return;
    }
    if (action.kind === "align") return repaint(cmd.align(data, t.index, f, action.value));
    if (action.kind === "size") return repaint(cmd.resize(data, t.index, f, action.up));
    const plain = esc(htmlToText(sanitizeHtml(t.el.innerHTML))).replace(/\n/g, "<br>");
    let next = cmd.setField(data, t.index, t.path, plain);
    if (!t.path.includes("."))
      next = cmd.updateSlide(next, t.index, {
        tamanho: { ...(next.slides[t.index]?.tamanho ?? { titulo: 1, texto: 1 }), [f]: 1 },
      });
    repaint(next);
  };
  const withIndex = (r: { data: CarouselData; index: number }) => repaint(r.data, { index: r.index });
  const actions: ToolbarActions = {
    undo: doc.undo,
    redo: doc.redo,
    go: (d) => doc.setIndex(index + d),
    add: () => withIndex(cmd.addSlide(data, index)),
    duplicate: () => withIndex(cmd.duplicateSlide(data, index)),
    move: (d) => withIndex(cmd.moveSlide(data, index, d)),
    remove: () => withIndex(cmd.removeSlide(data, index)),
    togglePanel: () => {
      setReviewOpen(false);
      setPanelOpen((v) => !v);
    },
    openImport: () => setDialog("import"),
    openBriefing: () => setDialog("briefing"),
    toggleReview: () => {
      setPanelOpen(false);
      setReviewOpen((v) => !v);
    },
    setTemplate: (t) => repaint(cmd.setTemplate(data, t)),
    setFormat: (f) => repaint(cmd.setMeta(data, { formato: f })),
    setQuality,
    downloadSlide: () => void exporter.downloadSlide(data, index, quality),
    downloadZip: () => void exporter.downloadZip(data, quality),
    downloadJson: () => exporter.downloadJson(data),
    openFeed: () => void exporter.feedImages(data).then((imgs) => imgs && setFeed(imgs)),
  };
  const onImage = async (file: File) => {
    try {
      const { file: name } = await api.uploadAsset(id, await shrinkImage(file), file.name);
      repaint(cmd.updateSlide(data, index, { imagem: name }));
    } catch (error) {
      setNotice(`Não foi possível enviar a imagem: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  return (
    <div className="carousel-editor" ref={root}>
      <Toolbar
        data={data}
        index={index}
        canUndo={doc.canUndo}
        canRedo={doc.canRedo}
        quality={quality}
        busy={exporter.busy}
        panelOpen={panelOpen}
        saveState={doc.saveState}
        saveError={doc.saveError}
        reviewCount={review.findings.length}
        actions={actions}
      />
      {doc.saveState === "conflict" ? (
        <ConflictBanner onLoadSaved={doc.reload} onKeepMine={() => void doc.keepMine()} />
      ) : null}
      {notice ? (
        <div className="carousel-notice" role="status">
          {notice}
          <button type="button" className="carousel-btn" aria-label="Fechar aviso" onClick={() => setNotice("")}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <div className="carousel-body">
        <SlideTrack
          data={data}
          index={index}
          typing={typing}
          assetUrl={assetUrl}
          onSelect={doc.setIndex}
          onRemove={(i) => withIndex(cmd.removeSlide(data, i))}
          onFieldInput={onFieldInput}
          onFieldFocus={setField}
          issues={review.counts}
        />
        {reviewOpen ? (
          <ReviewPanel
            findings={review.findings}
            onClose={() => setReviewOpen(false)}
            onSelect={doc.setIndex}
            onAskChat={() => {
              review.askChat();
              setNotice("Pedido de revisão colocado no chat. Confira e envie.");
            }}
          />
        ) : null}
        {panelOpen && slide ? (
          <SidePanel
            meta={data.meta}
            slide={slide}
            onMeta={(patch) => repaint(cmd.setMeta(data, patch), { coalesce: `meta:${Object.keys(patch).join()}` })}
            onSlide={(patch) =>
              repaint(cmd.updateSlide(data, index, patch), { coalesce: `slide:${index}:${Object.keys(patch).join()}` })
            }
            onImage={(f) => void onImage(f)}
            onClose={() => setPanelOpen(false)}
          >
            <ProfileSection
              state={business}
              onNotice={setNotice}
              onApply={(profile) => {
                const kit = brandFromProfile(profile);
                repaint(applyBrand(data, kit.paleta));
                setNotice(["Marca do perfil aplicada.", ...kit.warnings].join(" "));
              }}
            />
          </SidePanel>
        ) : null}
      </div>
      {field ? <FormatBar target={field} onAction={onFormat} /> : null}
      <EditorDialogs
        data={data}
        open={dialog}
        onClose={() => setDialog(null)}
        repaint={repaint}
        feed={feed}
        onFeedClose={() => setFeed(null)}
        caption={data.meta.legenda || slide?.titulo.replace(/<[^>]*>/g, "") || ""}
      />
    </div>
  );
}
