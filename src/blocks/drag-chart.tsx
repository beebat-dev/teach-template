import type { ReactNode } from "react";
import { line } from "d3-shape";
import { useLabel } from "@/lesson/context.tsx";
import { type Axis, Handle, Plot, type Point, type Scales } from "./plot.tsx";

type DragChartProps = {
  label: string;
  /** Each point with the name that a screen reader says. */
  points: (Point & { name: string })[];
  onMove: (index: number, y: number) => void;
  x: Axis;
  y: Axis & { step: number };
  /** More marks under the points, such as a mean that follows them. */
  children?: (scales: Scales) => ReactNode;
};

/** A line whose points the person drags up and down. */
export function DragChart({ label, points, onMove, x, y, children }: DragChartProps) {
  const text = useLabel();
  return (
    <figure className="grid gap-2">
      <Plot label={label} x={x} y={y}>
        {(scales) => {
          const path = line<Point>(
            (point) => scales.x(point.x),
            (point) => scales.y(point.y),
          );
          return (
            <>
              {children?.(scales)}
              <path
                d={path(points) ?? ""}
                fill="none"
                stroke="var(--chart-1)"
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {points.map((point, index) => (
                <Handle
                  key={point.name}
                  name={point.name}
                  at={{ x: scales.x(point.x), y: scales.y(point.y) }}
                  value={point.y}
                  axis={y}
                  scale={scales.y}
                  onChange={(value) => onMove(index, value)}
                />
              ))}
            </>
          );
        }}
      </Plot>
      <figcaption className="text-sm text-muted-foreground">{text("moveHelp")}</figcaption>
    </figure>
  );
}
