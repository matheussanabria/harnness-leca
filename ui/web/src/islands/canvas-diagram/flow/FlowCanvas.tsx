// React Flow rendering of the flow. The document is the single source of truth: nodes and edges are derived from it
// (features/flow/adapt.ts) and every gesture becomes one command through `editor.apply`.
import "@xyflow/react/dist/style.css";
import {
  Background,
  type Connection,
  Controls,
  type Edge,
  type FinalConnectionState,
  type NodeChange,
  ReactFlow,
  useReactFlow,
} from "@xyflow/react";
import { type DragEvent, useCallback, useMemo, useRef, useState } from "react";
import { toReactFlow } from "../../../features/flow/adapt.ts";
import { canConnect, connect, moveNode } from "../../../features/flow/commands.ts";
import { findCycleNodes } from "../../../features/flow/cycles.ts";
import { newId } from "../../../features/flow/ids.ts";
import { addNodeAtCenter } from "./addNode.ts";
import { FlowNodeView, type FlowRfNode } from "./FlowNodeView";
import { PALETTE_MIME } from "./Palette";
import type { FlowDoc } from "./useFlowDoc.ts";

const nodeTypes = { flow: FlowNodeView };
const GRID: [number, number] = [10, 10];
// A flow without a saved viewport opens framed, so nothing hides behind the side panels; never zoomed in past 100%.
const FIT = { padding: 0.25, maxZoom: 1 };

export function FlowCanvas({
  editor,
  dark,
  onNotice,
  stageRef,
}: {
  editor: FlowDoc;
  dark: boolean;
  onNotice: (message: string) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { doc, selection } = editor;
  const flow = useReactFlow();
  const [live, setLive] = useState<Record<string, { x: number; y: number }>>({});
  const connected = useRef(false);

  const cycle = useMemo(
    () => (doc.purpose === "executable" ? new Set(findCycleNodes(doc.graph)) : new Set<string>()),
    [doc],
  );

  const { nodes, edges } = useMemo(() => {
    const rf = toReactFlow(doc);
    const nodes: FlowRfNode[] = rf.nodes.map((node) => ({
      id: node.id,
      type: "flow",
      position: live[node.id] ?? node.position,
      selected: node.id === selection.node,
      data: {
        label: node.data.label,
        typeKey: node.type,
        cycle: cycle.has(node.id),
        ...(node.data.group ? { group: node.data.group } : {}),
      },
    }));
    const edges: Edge[] = rf.edges.map((edge) => ({ ...edge, selected: edge.id === selection.edge }));
    return { nodes, edges };
  }, [doc, live, selection, cycle]);

  // Position changes are held in `live` while dragging; the drop commits one `moveNode` (a single undo step).
  const onNodesChange = useCallback((changes: NodeChange<FlowRfNode>[]) => {
    for (const change of changes) {
      if (change.type === "position" && change.position) {
        const { id, position } = change;
        setLive((current) => ({ ...current, [id]: position }));
      }
    }
  }, []);

  const onConnect = (connection: Connection) => {
    connected.current = true;
    const { source, target, sourceHandle, targetHandle } = connection;
    const verdict = canConnect(doc, source, target, sourceHandle ?? undefined, targetHandle ?? undefined);
    if (!verdict.ok) return onNotice(verdict.reason);
    const taken = new Set(doc.graph.edges.map((edge) => edge.id));
    editor.apply(connect(doc, newId("e", taken), source, target, sourceHandle ?? undefined, targetHandle ?? undefined));
  };

  // Dropping on a node that has no matching port never reaches `onConnect`; explain it instead of failing silently.
  const onConnectEnd = (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    const wasConnected = connected.current;
    connected.current = false;
    if (wasConnected || !state.fromNode) return;
    // Over a node but not over one of its ports, React Flow reports no `toNode`: read the node under the pointer.
    const under =
      event.target instanceof Element ? event.target.closest(".react-flow__node")?.getAttribute("data-id") : null;
    const toId = state.toNode?.id ?? under;
    if (!toId) return;
    const verdict = canConnect(doc, state.fromNode.id, toId, state.fromHandle?.id ?? undefined);
    if (!verdict.ok) onNotice(verdict.reason);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const type = event.dataTransfer.getData(PALETTE_MIME);
    if (!type) return;
    const at = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const next = addNodeAtCenter(doc, type, at);
    if (editor.apply(next.doc)) editor.selectNode(next.id);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the drop target of the palette; the canvas inside is the interactive element
    <div className="flow-stage" ref={stageRef} onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        colorMode={dark ? "dark" : "light"}
        snapToGrid
        snapGrid={GRID}
        deleteKeyCode={null}
        disableKeyboardA11y
        fitView={!doc.layout.viewport}
        fitViewOptions={FIT}
        defaultViewport={doc.layout.viewport}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
        onNodesChange={onNodesChange}
        onNodeDragStart={(_event, node) => editor.selectNode(node.id)}
        onNodeDragStop={(_event, node) => {
          editor.apply(moveNode(doc, node.id, node.position));
          setLive({});
        }}
        onNodeClick={(_event, node) => editor.selectNode(node.id)}
        onEdgeClick={(_event, edge) => editor.selectEdge(edge.id)}
        onPaneClick={() => editor.selectNode(null)}
        onConnectStart={() => {
          connected.current = false;
        }}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
