// Properties of the selected node (label, type, group, params as key and value) or of the selected edge.
// Inputs commit on blur or Enter; `key` ties each input to the stored value so an undo refreshes what is shown.
import { useState } from "react";
import { deleteEdge, renameNode, setGroup, setNodeType, setParam } from "../../../features/flow/commands.ts";
import { NODE_TYPES } from "../../../features/flow/nodeTypes.ts";
import type { FlowDoc } from "./useFlowDoc.ts";

function CommitInput({
  label,
  value,
  placeholder,
  maxLength,
  onCommit,
}: {
  label: string;
  value: string;
  placeholder?: string;
  maxLength: number;
  onCommit: (next: string) => void;
}) {
  return (
    <input
      key={value}
      className="flow-field"
      aria-label={label}
      defaultValue={value}
      placeholder={placeholder}
      maxLength={maxLength}
      onBlur={(event) => event.currentTarget.value !== value && onCommit(event.currentTarget.value)}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

function NewParam({ onAdd }: { onAdd: (key: string, value: string) => void }) {
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const add = () => {
    if (!key.trim()) return;
    onAdd(key.trim(), value);
    setKey("");
    setValue("");
  };
  return (
    <div className="flow-param">
      <input
        className="flow-field"
        aria-label="Nova chave"
        placeholder="chave"
        value={key}
        maxLength={60}
        onChange={(e) => setKey(e.target.value)}
      />
      <input
        className="flow-field"
        aria-label="Novo valor"
        placeholder="valor"
        value={value}
        maxLength={1000}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
      <button type="button" className="diagram-btn" aria-label="Adicionar parâmetro" onClick={add}>
        <i className="fa-solid fa-plus" aria-hidden="true" />
      </button>
    </div>
  );
}

export function PropsPanel({ editor }: { editor: FlowDoc }) {
  const { doc, selection } = editor;
  const node = doc.graph.nodes.find((item) => item.id === selection.node);
  const edge = doc.graph.edges.find((item) => item.id === selection.edge);

  if (edge) {
    const name = (id: string) => doc.graph.nodes.find((item) => item.id === id)?.label || id;
    return (
      <aside className="flow-props" aria-label="Propriedades">
        <h2>Ligação</h2>
        <p className="flow-hint">
          {name(edge.from)} <i className="fa-solid fa-arrow-right" aria-hidden="true" /> {name(edge.to)}
        </p>
        <button type="button" className="diagram-btn" onClick={() => editor.apply(deleteEdge(doc, edge.id))}>
          <i className="fa-solid fa-trash" aria-hidden="true" /> Apagar ligação
        </button>
      </aside>
    );
  }
  if (!node) {
    return (
      <aside className="flow-props" aria-label="Propriedades">
        <h2>Propriedades</h2>
        <p className="flow-hint">Selecione um nó para editar rótulo, tipo, grupo e parâmetros.</p>
      </aside>
    );
  }
  return (
    <aside className="flow-props" aria-label="Propriedades">
      <h2>Propriedades</h2>
      <div className="flow-labeled">
        <span>Rótulo</span>
        <CommitInput
          label="Rótulo"
          value={node.label}
          maxLength={200}
          onCommit={(next) => editor.apply(renameNode(doc, node.id, next))}
        />
      </div>
      <label>
        Tipo
        <select
          className="flow-field"
          aria-label="Tipo"
          value={node.type}
          onChange={(e) => editor.apply(setNodeType(doc, node.id, e.target.value))}
        >
          {Object.entries(NODE_TYPES).map(([type, spec]) => (
            <option key={type} value={type}>
              {spec.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flow-labeled">
        <span>Grupo</span>
        <CommitInput
          label="Grupo"
          value={node.group ?? ""}
          placeholder="sem grupo"
          maxLength={60}
          onCommit={(next) => editor.apply(setGroup(doc, [node.id], next))}
        />
      </div>
      <h2>Parâmetros</h2>
      {Object.entries(node.params).map(([key, value]) => (
        <div className="flow-param" key={key}>
          <input className="flow-field" aria-label={`Chave ${key}`} value={key} disabled />
          <CommitInput
            label={`Valor de ${key}`}
            value={value}
            maxLength={1000}
            onCommit={(next) => editor.apply(setParam(doc, node.id, key, next))}
          />
          <button
            type="button"
            className="diagram-btn"
            aria-label={`Remover ${key}`}
            onClick={() => editor.apply(setParam(doc, node.id, key, ""))}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      ))}
      <NewParam onAdd={(key, value) => editor.apply(setParam(doc, node.id, key, value))} />
    </aside>
  );
}
