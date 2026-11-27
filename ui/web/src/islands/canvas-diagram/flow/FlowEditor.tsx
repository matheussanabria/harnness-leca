// Flow editor screen (approved prototype): bar on top, palette on the left, canvas in the middle, properties on the
// right. Loaded lazily by the diagram island, so React Flow costs nothing until a flow is opened.
import { ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DiagramBoard } from "../../../features/diagram/types.ts";
import type { FlowApi } from "../../../features/flow/api.ts";
import { missingPositions } from "../../../features/flow/layout.ts";
import type { FlowData } from "../../../features/flow/types.ts";
import { useShellTheme } from "../../canvas-board/useShellTheme";
import { ConflictBanner } from "../SaveStatus";
import { addNodeAtCenter } from "./addNode.ts";
import { FlowBar } from "./FlowBar";
import { FlowCanvas } from "./FlowCanvas";
import { FlowChatReview } from "./FlowChatReview";
import { FlowReviewStage } from "./FlowReviewStage";
import { Palette } from "./Palette";
import { PropsPanel } from "./PropsPanel";
import { useFlowActions } from "./useFlowActions.ts";
import { useFlowChatBridge } from "./useFlowChatBridge.ts";
import { useFlowDoc } from "./useFlowDoc.ts";
import { useFlowLayout } from "./useFlowLayout.ts";
import { useFlowLoad } from "./useFlowLoad.ts";
import { useFlowSave } from "./useFlowSave.ts";
import "./flow.css";

const NOTICE_MS = 3200;

function Notice({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <p className="diagram-notice" role="status">
      <i className={icon} aria-hidden="true" /> {children}
    </p>
  );
}

export function FlowEditor({ api, id }: { api: FlowApi; id: string }) {
  const { state, reload } = useFlowLoad(api, id);
  if (state.status === "loading") return <Notice icon="fa-solid fa-spinner fa-spin">Carregando fluxo</Notice>;
  if (state.status === "error") {
    return (
      <div className="diagram-notice" role="alert">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {state.message}{" "}
        <button type="button" className="diagram-btn" onClick={reload}>
          <i className="fa-solid fa-rotate" aria-hidden="true" /> Tentar de novo
        </button>
      </div>
    );
  }
  return <OpenFlow api={api} board={state.board} data={state.data} reload={reload} />;
}

function OpenFlowBody({
  api,
  board,
  data,
  reload,
}: {
  api: FlowApi;
  board: DiagramBoard;
  data: FlowData;
  reload: () => void;
}) {
  const dark = useShellTheme() === "dark";
  const save = useFlowSave(api, board.id, board.rev);
  const editor = useFlowDoc(data, save.touch);
  const actions = useFlowActions(editor);
  const [title, setTitle] = useState(board.title);
  const chat = useFlowChatBridge(board.id, board.title, editor);
  const [savedTitle, setSavedTitle] = useState(board.title);
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const say = useCallback((message: string) => {
    setNotice(message);
    clearTimeout(timer.current);
    if (message) timer.current = setTimeout(() => setNotice(""), NOTICE_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Organizar, and the first placement of a flow that arrived without coordinates (an AI answer): once, on open.
  const layout = useFlowLayout(editor, say);
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current) return;
    placed.current = true;
    if (missingPositions(data)) void layout.run("RIGHT");
  }, [data, layout]);

  async function commitTitle() {
    const next = title.trim();
    if (!next || next === savedTitle) return setTitle(savedTitle);
    try {
      await save.rename(next);
      setSavedTitle(next);
      setTitle(next);
    } catch (failure) {
      setTitle(savedTitle);
      say(failure instanceof Error ? failure.message : "Não foi possível renomear.");
    }
  }

  return (
    <section className="diagram-editor flow-editor" aria-label={`Fluxo ${savedTitle}`}>
      <FlowBar
        editor={editor}
        actions={actions}
        save={save}
        title={title}
        onTitle={setTitle}
        onCommitTitle={() => void commitTitle()}
        exportInput={() => ({ title: savedTitle, data: editor.doc, dark })}
        onNote={say}
        layout={layout}
      />
      {save.saveState === "conflict" && <ConflictBanner onLoadSaved={reload} onKeepMine={() => void save.keepMine()} />}
      <FlowChatReview chat={chat} />
      <FlowReviewStage chat={chat} dark={dark}>
        <Workspace editor={editor} actions={actions} dark={dark} onNotice={say} />
      </FlowReviewStage>
      {notice && (
        <p className="flow-toast" role="alert">
          <i className="fa-solid fa-ban" aria-hidden="true" /> {notice}
        </p>
      )}
    </section>
  );
}

function Workspace({
  editor,
  actions,
  dark,
  onNotice,
}: {
  editor: ReturnType<typeof useFlowDoc>;
  actions: ReturnType<typeof useFlowActions>;
  dark: boolean;
  onNotice: (message: string) => void;
}) {
  const flow = useReactFlow();
  const stageRef = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  function onKeyDown(event: React.KeyboardEvent) {
    actions.onKeyDown(event);
    // A deleted node takes the focus with it; hand it back so the next shortcut still lands in the editor.
    requestAnimationFrame(() => {
      if (!frame.current?.contains(document.activeElement)) frame.current?.focus();
    });
  }

  // Click on a palette chip: add at the center of the visible canvas, nudged so repeated clicks do not stack.
  function addAtCenter(type: string) {
    const rect = stageRef.current?.getBoundingClientRect();
    const nudge = (editor.doc.graph.nodes.length % 6) * 20;
    const center = flow.screenToFlowPosition({
      x: (rect ? rect.left + rect.width / 2 : 400) + nudge,
      y: (rect ? rect.top + rect.height / 2 : 300) + nudge,
    });
    const next = addNodeAtCenter(editor.doc, type, center);
    if (editor.apply(next.doc)) editor.selectNode(next.id);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: keyboard shortcuts of the canvas (Delete, Ctrl+Z, arrows) bubble up to this wrapper
    <div className="flow-workspace" ref={frame} tabIndex={-1} onKeyDown={onKeyDown}>
      <Palette onAdd={addAtCenter} />
      <FlowCanvas editor={editor} dark={dark} onNotice={onNotice} stageRef={stageRef} />
      <PropsPanel editor={editor} />
    </div>
  );
}

// The provider wraps the whole editor, not just the canvas: the bar's "Organizar" frames the view with `fitView`.
function OpenFlow(props: React.ComponentProps<typeof OpenFlowBody>) {
  return (
    <ReactFlowProvider>
      <OpenFlowBody {...props} />
    </ReactFlowProvider>
  );
}
