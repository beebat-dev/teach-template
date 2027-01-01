import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { type ScaleLinear, scaleLinear } from "d3-scale";
import { cn } from "cn";

export type Point = { x: number; y: number };

export type Axis = {
  name: string;
  from: number;
  to: number;
  /** Turns a value into the text at the axis and for a screen reader. */
  show?: (value: number) => string;
  /** Puts marks only at these values. */
  at?: number[];
};

export type Scales = { x: ScaleLinear<number, number>; y: ScaleLinear<number, number> };

const HEIGHT = 300;
const TOP = 34;
const BOTTOM = 52;

export const shown = ({ show }: Axis, value: number) => show?.(value) ?? value.toLocaleString();

/** A digit takes about 8 pixels and a Chinese character about 14. */
export const widthOf = (text: string) =>
  [...text].reduce((sum, character) => sum + (character > "\u2e80" ? 14 : 8), 0);

/** The width of an element, for a drawing whose text keeps its size on a narrow page. */
export function useWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  return { box, width };
}

type PlotProps = {
  label: string;
  x: Axis;
  y: Axis;
  children: (scales: Scales) => ReactNode;
  /** With these the whole plot can be drawn on. */
  onDraw?: (at: Point, start: boolean) => void;
};

/** Two axes, and the scales for what is drawn between them. */
export function Plot({ label, x, y, children, onDraw }: PlotProps) {
  const { box, width } = useWidth();
  const up = scaleLinear([y.from, y.to], [HEIGHT - BOTTOM, TOP]);
  const marks = y.at ?? up.ticks(5);
  const left = Math.max(...marks.map((mark) => widthOf(shown(y, mark)))) + 16;
  const right = Math.max(22, widthOf(shown(x, x.at?.at(-1) ?? x.to)) / 2 + 2);
  const across = scaleLinear([x.from, x.to], [left + 10, width - right]);
  const scales = { x: across, y: up };
  const drawing = useRef(false);
  const draw = (event: PointerEvent<SVGSVGElement>, start: boolean) => {
    const { left: edge, top } = event.currentTarget.getBoundingClientRect();
    const at = { x: across.invert(event.clientX - edge), y: up.invert(event.clientY - top) };
    onDraw?.(at, start);
  };
  const handlers = onDraw && {
    onPointerDown(event: PointerEvent<SVGSVGElement>) {
      drawing.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      draw(event, true);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => drawing.current && draw(event, false),
    onPointerUp: () => (drawing.current = false),
    onPointerCancel: () => (drawing.current = false),
  };
  return (
    <div ref={box} className="min-w-0">
      <svg
        role="group"
        aria-label={label}
        width={width}
        height={HEIGHT}
        {...handlers}
        className={cn("block text-[13px] select-none", onDraw && "cursor-crosshair touch-none")}
      >
        <text x={0} y={14} className="fill-muted-foreground">
          {y.name}
        </text>
        {marks.map((mark) => (
          <g key={mark}>
            <line
              x1={left}
              x2={width - right}
              y1={up(mark)}
              y2={up(mark)}
              className="stroke-border"
            />
            <text
              x={left - 8}
              y={up(mark) + 4}
              textAnchor="end"
              className="fill-muted-foreground tabular-nums"
            >
              {shown(y, mark)}
            </text>
          </g>
        ))}
        {(x.at ?? across.ticks(Math.max(2, Math.floor(width / 110)))).map((mark) => (
          <text
            key={mark}
            x={across(mark)}
            y={HEIGHT - BOTTOM + 20}
            textAnchor="middle"
            className="fill-muted-foreground tabular-nums"
          >
            {shown(x, mark)}
          </text>
        ))}
        <text x={width - right} y={HEIGHT - 8} textAnchor="end" className="fill-muted-foreground">
          {x.name}
        </text>
        {children(scales)}
      </svg>
    </div>
  );
}

type HandleProps = {
  name: string;
  at: { x: number; y: number };
  value: number;
  axis: Axis & { step: number };
  /** The vertical scale, to turn the pointer into a value. Without it only the keyboard moves it. */
  scale?: Scales["y"];
  /** Whether the person has put it somewhere. */
  placed?: boolean;
  color?: string;
  onChange: (value: number) => void;
};

/** Puts a value on the axis: inside its ends and on a whole number of steps. */
export const onStep = ({ from, to, step }: HandleProps["axis"], value: number) =>
  Number(Math.min(to, Math.max(from, from + Math.round((value - from) / step) * step)).toFixed(6));

/** A point that moves up and down, with the pointer or with the arrow keys. */
export function Handle({
  name,
  at,
  value,
  axis,
  scale,
  placed = true,
  color = "var(--chart-1)",
  onChange,
}: HandleProps) {
  const dragging = useRef(false);
  const handle = useRef<SVGGElement>(null);
  const draggable = scale !== undefined;
  // Chromium ignores touch-action inside an SVG, and React listens to touchstart passively.
  useEffect(() => {
    if (!draggable) return;
    const element = handle.current!;
    const keepPage = (event: TouchEvent) => event.preventDefault();
    element.addEventListener("touchstart", keepPage, { passive: false });
    return () => element.removeEventListener("touchstart", keepPage);
  }, [draggable]);
  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowUp: value + axis.step,
      ArrowRight: value + axis.step,
      ArrowDown: value - axis.step,
      ArrowLeft: value - axis.step,
      PageUp: value + axis.step * 10,
      PageDown: value - axis.step * 10,
      Home: axis.from,
      End: axis.to,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(onStep(axis, next));
  };
  const handlers = scale && {
    onPointerDown(event: PointerEvent<SVGGElement>) {
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.focus({ preventScroll: true });
    },
    onPointerMove(event: PointerEvent<SVGGElement>) {
      if (!dragging.current) return;
      const { top } = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
      onChange(onStep(axis, scale.invert(event.clientY - top)));
    },
    onPointerUp: () => (dragging.current = false),
    onPointerCancel: () => (dragging.current = false),
  };
  return (
    <g
      ref={handle}
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-orientation="vertical"
      aria-valuemin={axis.from}
      aria-valuemax={axis.to}
      aria-valuenow={value}
      aria-valuetext={placed ? shown(axis, value) : "?"}
      transform={`translate(${at.x} ${at.y})`}
      onKeyDown={onKeyDown}
      {...handlers}
      className={cn("group outline-none", scale && "cursor-ns-resize")}
    >
      <circle r={22} fill="transparent" />
      <circle
        r={14}
        className="fill-none stroke-ring stroke-3 opacity-0 group-focus-visible:opacity-50"
      />
      <circle
        r={placed ? 8 : 6}
        fill={placed ? color : "var(--card)"}
        stroke={placed ? "var(--card)" : "var(--muted-foreground)"}
        strokeWidth={2}
      />
      {placed && (
        <text
          y={-18}
          textAnchor="middle"
          className="pointer-events-none fill-foreground stroke-card text-sm font-bold opacity-0 [paint-order:stroke] [stroke-width:4] group-hover:opacity-100 group-focus:opacity-100"
        >
          {shown(axis, value)}
        </text>
      )}
    </g>
  );
}
