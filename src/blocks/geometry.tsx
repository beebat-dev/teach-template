// The package does not export its style sheet.
import "../../node_modules/jsxgraph/distrib/jsxgraph.css";
import { useEffect, useEffectEvent, useRef } from "react";
import JXG, { type Board } from "jsxgraph";
import { useLabel } from "@/lesson/context.tsx";
import { useDark } from "@/ui/use-dark.ts";

type GeometryProps = {
  label: string;
  /** What is seen: left, top, right and bottom. */
  box: [left: number, top: number, right: number, bottom: number];
  /**
   * Draws on the board of JSXGraph, once. `color` gives the value of a variable of the theme, such
   * as `--chart-1`. A point with a name can be reached with Tab and moved with the arrow keys.
   */
  draw: (board: Board, color: (name: string) => string) => void;
  /** Called after each movement, for example to show a measured angle. */
  onMove?: (board: Board) => void;
  axis?: boolean;
};

/** What the types of JSXGraph leave out. */
type Movable = {
  name: string;
  isDraggable: boolean;
  rendNode: Element;
  setAttribute: (change: { tabindex: number }) => void;
};

/** A construction whose points the person moves while everything that depends on them follows. */
export function Geometry({ label, box, draw, onMove, axis = false }: GeometryProps) {
  const text = useLabel();
  const dark = useDark();
  const host = useRef<HTMLDivElement>(null);
  const begin = useEffectEvent(draw);
  const moved = useEffectEvent((board: Board) => onMove?.(board));
  const [left, top, right, bottom] = box;

  useEffect(() => {
    const element = host.current!;
    const color = (name: string) => getComputedStyle(element).getPropertyValue(name).trim();
    const attributes = {
      boundingbox: [left, top, right, bottom] as GeometryProps["box"],
      keepAspectRatio: true,
      axis,
      showCopyright: false,
      showNavigation: false,
      pan: { enabled: false },
      zoom: { wheel: false },
      keyboard: { enabled: true, dx: 10, dy: 10 },
      defaultAxes: {
        x: { strokeColor: color("--muted-foreground") },
        y: { strokeColor: color("--muted-foreground") },
      },
    };
    const board = JXG.JSXGraph.initBoard(element, attributes);
    begin(board, color);
    for (const element of board.objectsList) {
      if (!JXG.isPoint(element)) continue;
      const point = element as unknown as Movable;
      if (!point.name || !point.isDraggable) continue;
      point.setAttribute({ tabindex: 0 });
      point.rendNode.setAttribute("data-point", point.name);
      point.rendNode.setAttribute("aria-label", point.name);
    }
    board.on("update", () => moved(board));
    moved(board);
    return () => JXG.JSXGraph.freeBoard(board);
  }, [left, top, right, bottom, axis, dark]);

  return (
    <figure className="grid gap-2">
      <div
        ref={host}
        aria-label={label}
        className="w-full touch-none rounded-2xl border-2! border-border! bg-card! [&_.JXGtext]:text-foreground!"
        style={{ aspectRatio: `${right - left} / ${top - bottom}` }}
      />
      <figcaption className="text-sm text-muted-foreground">{text("moveHelp")}</figcaption>
    </figure>
  );
}
