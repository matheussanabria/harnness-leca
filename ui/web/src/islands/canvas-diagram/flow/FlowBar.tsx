// Top bar of the flow editor: title, purpose, undo/redo, duplicate, delete, export and the save status.
import { setPurpose } from "../../../features/flow/commands.ts";
import type { FlowExportInput } from "../../../features/flow/exportPlan.ts";
import type { FlowPurpose } from "../../../features/flow/types.ts";
import { SaveStatus } from "../SaveStatus";
import { FlowExportMenu } from "./FlowExportMenu";
import { FlowLayoutMenu } from "./FlowLayoutMenu";
import type { FlowActions } from "./useFlowActions.ts";
import type { FlowDoc } from "./useFlowDoc.ts";
import type { FlowLayoutApi } from "./useFlowLayout.ts";
import type { FlowSave } from "./useFlowSave.ts";

export function FlowBar({
  editor,
  actions,
  save,
  title,
  onTitle,
  onCommitTitle,
  exportInput,
  onNote,
  layout,
}: {
  editor: FlowDoc;
  actions: FlowActions;
  save: FlowSave;
  title: string;
  onTitle: (value: string) => void;
  onCommitTitle: () => void;
  exportInput: () => FlowExportInput;
  onNote: (note: string) => void;
  layout: FlowLayoutApi;
}) {
  const { doc, selection } = editor;
  return (
    <header className="diagram-editor__bar">
      <i className="fa-solid fa-route" aria-hidden="true" />
      <input
        className="diagram-editor__title"
        aria-label="Título do fluxo"
        value={title}
        maxLength={120}
        onChange={(event) => onTitle(event.target.value)}
        onBlur={onCommitTitle}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      />
      <label className="flow-purpose">
        Finalidade
        <select
          className="flow-field"
          value={doc.purpose}
          onChange={(event) => editor.apply(setPurpose(doc, event.target.value as FlowPurpose))}
        >
          <option value="doc">Documentação</option>
          <option value="executable">Executável</option>
        </select>
      </label>
      <button
        type="button"
        className="diagram-btn"
        title="Desfazer (Ctrl+Z)"
        aria-label="Desfazer"
        disabled={!editor.canUndo}
        onClick={editor.undo}
      >
        <i className="fa-solid fa-rotate-left" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="diagram-btn"
        title="Refazer (Ctrl+Y)"
        aria-label="Refazer"
        disabled={!editor.canRedo}
        onClick={editor.redo}
      >
        <i className="fa-solid fa-rotate-right" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="diagram-btn"
        title="Duplicar (Ctrl+D)"
        disabled={!selection.node}
        onClick={actions.duplicate}
      >
        <i className="fa-regular fa-clone" aria-hidden="true" /> Duplicar
      </button>
      <button
        type="button"
        className="diagram-btn"
        title="Apagar (Delete)"
        disabled={!selection.node && !selection.edge}
        onClick={actions.remove}
      >
        <i className="fa-solid fa-trash" aria-hidden="true" /> Apagar
      </button>
      <FlowLayoutMenu layout={layout} disabled={doc.graph.nodes.length === 0} />
      <SaveStatus state={save.saveState} detail={save.errorMessage} />
      <FlowExportMenu input={exportInput} onNote={onNote} />
    </header>
  );
}
