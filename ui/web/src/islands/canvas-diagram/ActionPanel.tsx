// The action panel of the Mermaid editor (EP-21.14, approved prototype): builds sequence and ER diagrams with forms.
// Every action is an edit of the code, which stays visible next to it; the logic lives in features/diagram/actions.
import type { ActionSpec } from "../../features/diagram/actions/index.ts";
import { ActionField } from "./panel/ActionField";
import type { ActionPanelState } from "./panel/useActionPanel.ts";
import "./panel/action-panel.css";

function ActionForm({
  spec,
  panel,
  source,
  locked,
}: {
  spec: ActionSpec;
  panel: ActionPanelState;
  source: string;
  locked: boolean;
}) {
  return (
    <form
      className="action-form"
      aria-label={spec.label}
      onSubmit={(event) => {
        event.preventDefault();
        panel.run(spec);
      }}
    >
      <p className="action-form__hint">{spec.hint}</p>
      {spec.fields.map((field) => (
        <ActionField
          key={field.name}
          id={`action-${spec.id}-${field.name}`}
          field={field}
          values={panel.values}
          source={source}
          onChange={panel.setValue}
        />
      ))}
      {panel.error && (
        <p className="action-form__error" role="alert">
          <i className="fa-solid fa-circle-exclamation" aria-hidden="true" /> {panel.error}
        </p>
      )}
      <button type="submit" className="diagram-btn action-form__run" disabled={locked}>
        <i className="fa-solid fa-plus" aria-hidden="true" /> Adicionar ao diagrama
      </button>
    </form>
  );
}

export function ActionPanel({
  actions,
  panel,
  source,
  locked,
}: {
  actions: readonly ActionSpec[];
  panel: ActionPanelState;
  source: string;
  /** True while a chat change is under review: the code cannot change. */
  locked: boolean;
}) {
  return (
    <aside className="action-panel" aria-label="Montar o diagrama sem escrever código">
      <h2>
        <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /> Montar sem escrever código
      </h2>
      <p className="action-panel__intro">Cada ação escreve no código ao lado e explica o que escreveu.</p>
      {actions.map((spec) => {
        const open = panel.openId === spec.id;
        return (
          <div key={spec.id} className={open ? "action-item action-item--open" : "action-item"}>
            <button type="button" aria-expanded={open} data-action={spec.id} onClick={() => panel.toggle(spec)}>
              <i className={spec.icon} aria-hidden="true" /> <span>{spec.label}</span>
              <i className={open ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"} aria-hidden="true" />
            </button>
            {open && <ActionForm spec={spec} panel={panel} source={source} locked={locked} />}
          </div>
        );
      })}
    </aside>
  );
}

export function ActionExplanation({ panel }: { panel: ActionPanelState }) {
  if (!panel.outcome) return null;
  return (
    <div className="action-explain" role="status">
      <small>
        <i className="fa-solid fa-lightbulb" aria-hidden="true" /> O que a última ação escreveu
      </small>
      <p>{panel.outcome.explanation}</p>
      <button type="button" className="diagram-btn" onClick={panel.undo}>
        <i className="fa-solid fa-rotate-left" aria-hidden="true" /> Desfazer (Ctrl+Z)
      </button>
    </div>
  );
}
