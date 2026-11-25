// Layer tree of the shared inspector: eye, lock, name (select and point out), up and down, drag to reorder, remove.
// It renders InspectorGroup data and calls InspectorCallbacks; it knows no editor.
import { useState } from "react";
import type { InspectorCallbacks, InspectorGroup, InspectorNode } from "./types.ts";

interface Props {
  groups: InspectorGroup[];
  selectedId: string;
  callbacks: InspectorCallbacks;
}

export function LayerTree({ groups, selectedId, callbacks }: Props) {
  const [dragging, setDragging] = useState<{ id: string; group: string } | null>(null);

  const row = (group: InspectorGroup, node: InspectorNode) => {
    const movable = group.nodes.filter((n) => n.movable);
    const at = movable.findIndex((n) => n.id === node.id);
    const canMove = node.movable && !node.locked;
    const classes = [
      "inspector-node",
      node.id === selectedId ? "is-selected" : "",
      node.hidden ? "is-hidden" : "",
      node.locked ? "is-locked" : "",
      dragging?.id === node.id ? "is-dragging" : "",
    ];
    return (
      <li
        key={node.id}
        className={classes.filter(Boolean).join(" ")}
        data-layer={node.id}
        draggable={canMove}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", node.id);
          setDragging({ id: node.id, group: group.id });
        }}
        onDragOver={(e) => {
          if (dragging && dragging.group === group.id && node.movable) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (dragging && dragging.group === group.id && dragging.id !== node.id)
            callbacks.onDrop(dragging.id, node.id);
          setDragging(null);
        }}
        onDragEnd={() => setDragging(null)}
      >
        <button
          type="button"
          className="inspector-node__icon"
          aria-label={`${node.hidden ? "Mostrar" : "Esconder"} ${node.label}`}
          aria-pressed={!node.hidden}
          disabled={node.locked}
          onClick={() => callbacks.onToggleHidden(node.id)}
        >
          <i className={`fa-solid ${node.hidden ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="inspector-node__icon"
          aria-label={`${node.locked ? "Destravar" : "Travar"} ${node.label}`}
          aria-pressed={node.locked}
          onClick={() => callbacks.onToggleLocked(node.id)}
        >
          <i className={`fa-solid ${node.locked ? "fa-lock" : "fa-lock-open"}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="inspector-node__name"
          onClick={() => {
            callbacks.onSelect(node.id);
            if (!node.locked) callbacks.onPointOut(node.id);
          }}
        >
          <i className={node.icon} aria-hidden="true" /> {node.label}
          {node.badge ? <small> {node.badge}</small> : null}
        </button>
        {node.movable ? (
          <>
            <button
              type="button"
              className="inspector-node__icon"
              aria-label={`Subir ${node.label}`}
              disabled={!canMove || at <= 0}
              onClick={() => callbacks.onMove(node.id, -1)}
            >
              <i className="fa-solid fa-arrow-up" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="inspector-node__icon"
              aria-label={`Descer ${node.label}`}
              disabled={!canMove || at >= movable.length - 1}
              onClick={() => callbacks.onMove(node.id, 1)}
            >
              <i className="fa-solid fa-arrow-down" aria-hidden="true" />
            </button>
          </>
        ) : null}
        {node.removable && callbacks.onRemove ? (
          <button
            type="button"
            className="inspector-node__icon"
            aria-label={`Remover ${node.label}`}
            disabled={node.locked}
            onClick={() => callbacks.onRemove?.(node.id)}
          >
            <i className="fa-solid fa-trash" aria-hidden="true" />
          </button>
        ) : null}
      </li>
    );
  };

  return (
    <div className="inspector-tree">
      {groups.map((g) => (
        <section key={g.id} className="inspector-group" aria-label={g.title ?? g.id}>
          {g.title ? <h4>{g.title}</h4> : null}
          <ul>{g.nodes.map((n) => row(g, n))}</ul>
        </section>
      ))}
    </div>
  );
}
