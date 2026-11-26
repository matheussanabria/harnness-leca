// Editor screen: title, save status, export, text on the left and live preview on the right (approved prototype).
import { useRef, useState } from "react";
import { actionsFor } from "../../features/diagram/actions/index.ts";
import type { DiagramApi } from "../../features/diagram/api.ts";
import { detectType } from "../../features/diagram/detect.ts";
import type { DiagramBoard, DiagramData, DiagramTheme } from "../../features/diagram/types.ts";
import { useShellTheme } from "../canvas-board/useShellTheme";
import { ActionExplanation, ActionPanel } from "./ActionPanel";
import { ChatReview } from "./ChatReview";
import { ExportMenu } from "./ExportMenu";
import { useActionPanel } from "./panel/useActionPanel.ts";
import { ReviewPreview } from "./ReviewPreview";
import { ConflictBanner, SaveStatus } from "./SaveStatus";
import { SourceEditor } from "./SourceEditor";
import { useDiagramChat } from "./useDiagramChat";
import { useDiagramLoad } from "./useDiagramLoad";
import { useDiagramSave } from "./useDiagramSave";
import { usePreview } from "./usePreview";
import { useTextHistory } from "./useTextHistory.ts";

function Notice({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <p className="diagram-notice" role="status">
      <i className={icon} aria-hidden="true" /> {children}
    </p>
  );
}

export function DiagramEditor({ api, id }: { api: DiagramApi; id: string }) {
  const { state, reload } = useDiagramLoad(api, id);
  if (state.status === "loading") return <Notice icon="fa-solid fa-spinner fa-spin">Carregando diagrama</Notice>;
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
  return <OpenDiagram api={api} board={state.board} data={state.data} reload={reload} />;
}

function OpenDiagram({
  api,
  board,
  data,
  reload,
}: {
  api: DiagramApi;
  board: DiagramBoard;
  data: DiagramData;
  reload: () => void;
}) {
  const shell = useShellTheme();
  const theme: DiagramTheme = shell === "dark" ? "dark" : "default";
  const [source, setSource] = useState(data.source);
  const [title, setTitle] = useState(board.title);
  const [savedTitle, setSavedTitle] = useState(board.title);
  const [note, setNote] = useState("");
  const save = useDiagramSave(api, board.id, board.rev);
  const preview = usePreview(board.id, source, theme);

  const detected = detectType(source);
  const type = detected.kind === "supported" ? detected.type : data.diagramType;
  const error = preview.state?.status === "error" ? preview.state : null;

  function edit(next: string) {
    setSource(next);
    const found = detectType(next);
    save.touch(next, found.kind === "supported" ? found.type : data.diagramType);
  }

  // One undo history for everything that changes the code: typing, a panel action and an accepted chat change. Each
  // of them reaches `edit`, so they all save the same way.
  const area = useRef<HTMLTextAreaElement>(null);
  const underReview = useRef(false);
  const history = useTextHistory({ initial: data.source, area, locked: () => underReview.current, onText: edit });
  const chat = useDiagramChat({
    boardId: board.id,
    title: savedTitle,
    source,
    onApply: (next) => history.write(next, "step"),
    onUndo: history.undo,
  });
  const panel = useActionPanel({ source, area, onWrite: (next) => history.write(next, "step"), onUndo: history.undo });
  const actions = actionsFor(type);
  const locked = chat.review !== null;
  underReview.current = locked;

  async function commitTitle() {
    const next = title.trim();
    if (!next || next === savedTitle) return setTitle(savedTitle);
    try {
      await save.rename(next);
      setSavedTitle(next);
      setTitle(next);
    } catch (failure) {
      setTitle(savedTitle);
      setNote(failure instanceof Error ? failure.message : "Não foi possível renomear.");
    }
  }

  return (
    <section className="diagram-editor" aria-label={`Diagrama ${savedTitle}`}>
      <header className="diagram-editor__bar">
        <input
          className="diagram-editor__title"
          aria-label="Título do diagrama"
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => void commitTitle()}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        />
        <span className="diagram-pill">{type}</span>
        <SaveStatus state={save.saveState} detail={save.errorMessage} />
        <ExportMenu
          dark={shell === "dark"}
          onNote={setNote}
          input={() => ({ title: savedTitle, source, render: preview.lastGood(), hasError: error !== null })}
        />
      </header>
      {save.saveState === "conflict" && <ConflictBanner onLoadSaved={reload} onKeepMine={() => void save.keepMine()} />}
      {note && (
        <p className="diagram-warning" role="status">
          <i className="fa-solid fa-circle-info" aria-hidden="true" /> {note}
        </p>
      )}
      <ChatReview chat={chat} />
      <div className={actions.length ? "diagram-editor__split diagram-editor__split--panel" : "diagram-editor__split"}>
        {actions.length > 0 && <ActionPanel actions={actions} panel={panel} source={source} locked={locked} />}
        <div className="diagram-editor__source">
          <SourceEditor
            value={source}
            errorLine={error?.line}
            onChange={(next) => history.write(next, "type")}
            locked={locked}
            marked={panel.marked}
            textRef={area}
          />
          <ActionExplanation panel={panel} />
          {chat.review && (
            <p className="chat-review__hold" role="status">
              <i className="fa-solid fa-lock" aria-hidden="true" /> O código fica como está até você decidir.
            </p>
          )}
          <div className={error ? "diagram-errbox diagram-errbox--bad" : "diagram-errbox"} role="status">
            {error ? (
              <>
                <i className="fa-solid fa-circle-exclamation" aria-hidden="true" /> <span>{error.message}</span>
              </>
            ) : (
              <>
                <i className="fa-solid fa-circle-check" aria-hidden="true" /> Sintaxe válida
              </>
            )}
          </div>
        </div>
        <ReviewPreview review={chat.review} current={preview.state} theme={theme} boardId={board.id} />
      </div>
    </section>
  );
}
