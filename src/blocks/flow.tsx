import "@xyflow/react/dist/base.css";
import { useMemo } from "react";
import dagre, { type EdgeLabel, type GraphLabel, type NodeLabel } from "@dagrejs/dagre";
import {
  BaseEdge,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import { curveBasis, line } from "d3-shape";
import { Pick } from "./pick.tsx";
import { useWidth, widthOf } from "./plot.tsx";

type Box = Node<{ text: string; picked: boolean; down: boolean; onPick?: (id: string) => void }>;

type Spot = { x: number; y: number };
type Arrow = Edge<{ points: Spot[]; word?: string; at: Spot }>;

type FlowProps = {
  label: string;
  /** Each box with the text in it. */
  boxes: Record<string, string>;
  /** Arrows from one box to another, each with an optional word beside it. */
  arrows: [from: string, to: string, word?: string][];
  picked?: string;
  /** Lets the person choose a box, for example to read more about it. */
  onPick?: (id: string) => void;
};

const HEIGHT = 44;
/** Under this width the arrows go down instead of to the right. */
const NARROW = 560;

function BoxView({ id, data: { text, picked, down, onPick } }: NodeProps<Box>) {
  return (
    <>
      <Handle type="target" position={down ? Position.Top : Position.Left} className="invisible" />
      {onPick ? (
        <Pick picked={picked} onClick={() => onPick(id)} className="size-full whitespace-nowrap">
          {text}
        </Pick>
      ) : (
        <div className="grid size-full place-items-center rounded-xl border-2 border-border bg-card px-3 text-sm font-bold whitespace-nowrap">
          {text}
        </div>
      )}
      <Handle
        type="source"
        position={down ? Position.Bottom : Position.Right}
        className="invisible"
      />
    </>
  );
}

/** Follows the way that dagre found around the boxes. */
function ArrowView({ data, markerEnd }: EdgeProps<Arrow>) {
  const { points, word, at } = data!;
  return (
    <>
      <BaseEdge
        path={way(points) ?? ""}
        markerEnd={markerEnd}
        style={{ stroke: "var(--muted-foreground)", strokeWidth: 2 }}
      />
      {word && (
        <EdgeLabelRenderer>
          <span
            className="absolute -translate-1/2 rounded bg-card px-1 text-[13px]"
            style={{ left: at.x, top: at.y }}
          >
            {word}
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const way = line<Spot>(
  ({ x }) => x,
  ({ y }) => y,
).curve(curveBasis);

const nodeTypes = { box: BoxView };
const edgeTypes = { arrow: ArrowView };
/** React Flow describes moving a box by keyboard, and nothing here can be moved. */
const silent = {
  "node.a11yDescription.default": "",
  "node.a11yDescription.keyboardDisabled": "",
  "edge.a11yDescription.default": "",
};

/** Boxes and arrows that place themselves. */
export function Flow({ label, boxes, arrows, picked, onPick }: FlowProps) {
  const { box, width } = useWidth();
  const down = width < NARROW;
  const { nodes, edges, size } = useMemo(() => {
    const graph = new dagre.graphlib.Graph<GraphLabel, NodeLabel, EdgeLabel>()
      .setGraph({ rankdir: down ? "TB" : "LR", ranksep: down ? 44 : 64, nodesep: 24 })
      .setDefaultEdgeLabel(() => ({}));
    for (const [id, text] of Object.entries(boxes)) {
      graph.setNode(id, { width: widthOf(text) + 36, height: HEIGHT });
    }
    for (const [from, to, word = ""] of arrows) {
      graph.setEdge(from, to, { width: widthOf(word) + 12, height: 20, labelpos: "c" });
    }
    dagre.layout(graph);
    return {
      size: graph.graph(),
      nodes: Object.keys(boxes).map((id): Box => {
        const { x = 0, y = 0, width: wide, height } = graph.node(id);
        const position = { x: x - wide / 2, y: y - height / 2 };
        const data = { text: boxes[id]!, picked: picked === id, down, onPick };
        return { id, type: "box", position, width: wide, height, data };
      }),
      edges: arrows.map(([source, target, word]): Arrow => {
        const { points = [], x = 0, y = 0 } = graph.edge(source, target);
        return {
          id: `${source} ${target}`,
          type: "arrow",
          source,
          target,
          markerEnd: { type: MarkerType.ArrowClosed, color: "var(--muted-foreground)" },
          data: { points, word, at: { x, y } },
        };
      }),
    };
  }, [boxes, arrows, picked, onPick, down]);
  const scale = Math.min(1, width / ((size.width ?? 0) + 24));
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      style={{ height: (size.height ?? 0) * scale + 40 }}
      className="min-w-0"
    >
      <ReactFlow
        key={`${down} ${width}`}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        ariaLabelConfig={silent}
        style={{ background: "transparent" }}
        fitView
        fitViewOptions={{ padding: "12px", maxZoom: 1 }}
        minZoom={0.1}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        panOnDrag={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        preventScrolling={false}
      />
    </div>
  );
}
