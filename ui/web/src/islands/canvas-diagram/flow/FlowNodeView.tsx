// One generic node component driven by the catalog (features/flow/nodeTypes.ts): a new node type needs no UI code.
// Ports become React Flow handles named after the port; a node with several outputs (decision) labels them.
import { Handle, type Node, type NodeProps, Position } from "@xyflow/react";
import { NODE_TYPES, portFraction } from "../../../features/flow/nodeTypes.ts";

export interface FlowNodeData extends Record<string, unknown> {
  label: string;
  typeKey: string;
  group?: string;
  /** True when the node sits on a cycle of an executable flow. */
  cycle: boolean;
}

export type FlowRfNode = Node<FlowNodeData, "flow">;

const PORT_LABELS: Record<string, string> = { yes: "sim", no: "não" };

export function FlowNodeView({ data, selected }: NodeProps<FlowRfNode>) {
  const spec = NODE_TYPES[data.typeKey];
  const inputs = spec?.inputs ?? [];
  const outputs = spec?.outputs ?? [];
  const className = ["flow-node", selected ? "flow-node--selected" : "", data.cycle ? "flow-node--cycle" : ""];
  return (
    <div
      className={className.filter(Boolean).join(" ")}
      style={{ "--flow-color": spec?.color ?? "#868e96" } as React.CSSProperties}
      data-node-type={data.typeKey}
    >
      {data.group && <span className="flow-node__group">{data.group}</span>}
      <b className="flow-node__label">
        <i className={spec?.icon ?? "fa-regular fa-square"} aria-hidden="true" /> {data.label || spec?.label}
      </b>
      <small>{spec?.label ?? data.typeKey}</small>
      {inputs.map((port, index) => (
        <Handle
          key={port}
          id={port}
          type="target"
          position={Position.Left}
          className="flow-port"
          style={{ top: `${portFraction(index, inputs.length) * 100}%` }}
        />
      ))}
      {outputs.map((port, index) => (
        <Handle
          key={port}
          id={port}
          type="source"
          position={Position.Right}
          className="flow-port"
          style={{ top: `${portFraction(index, outputs.length) * 100}%` }}
        >
          {outputs.length > 1 && <span className="flow-port__label">{PORT_LABELS[port] ?? port}</span>}
        </Handle>
      ))}
    </div>
  );
}
