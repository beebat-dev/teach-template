import { useRef } from "react";
import { line } from "d3-shape";
import { useKept, useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";
import { type Axis, Handle, onStep, Plot, type Point, shown } from "./plot.tsx";

type CompleteChartProps = {
  label: string;
  /** The part of the line that is there from the start. */
  known: Point[];
  /** How the line really goes on. */
  real: Point[];
  x: Axis;
  y: Axis & { step: number };
  /** Shows the real line without a drawing, for a person who skipped or asked for the answer. */
  revealed?: boolean;
  /** Called with the heights the person drew, in the order of `real`. */
  onDone: (drawn: number[]) => void;
};

const Key = ({ color, name, dashed }: { color: string; name: string; dashed?: boolean }) => (
  <span className="inline-flex items-center gap-2">
    <svg width={24} height={4} aria-hidden>
      <line
        x2={24}
        y1={2}
        y2={2}
        stroke={color}
        strokeWidth={3}
        strokeDasharray={dashed ? "6 4" : ""}
      />
    </svg>
    {name}
  </span>
);

/** A line that the person completes before the real one appears. */
export function CompleteChart({ label, known, real, x, y, revealed, onDone }: CompleteChartProps) {
  const text = useLabel();
  const [drawn, setDrawn] = useKept<(number | null)[]>(
    `drawn ${label}`,
    Array(real.length).fill(null),
  );
  const [done, setDone] = useKept(`done ${label}`, false);
  const last = useRef<{ index: number; y: number }>(undefined);
  const open = !done && !revealed;
  const start = known.at(-1)!;

  const draw = (at: Point, first: boolean) => {
    const near = real.map((point) => Math.abs(point.x - at.x));
    const index = near.indexOf(Math.min(...near));
    const from = first || !last.current ? { index, y: at.y } : last.current;
    const next = [...drawn];
    // A quick stroke jumps over points, so the ones between get a height on the way.
    const way = Math.sign(index - from.index);
    for (let place = from.index; ; place += way) {
      const share = way ? (place - from.index) / (index - from.index) : 1;
      if (place !== from.index || !way) next[place] = onStep(y, from.y + (at.y - from.y) * share);
      if (place === index) break;
    }
    last.current = { index, y: at.y };
    setDrawn(next);
  };
  const mine = [
    start,
    ...real.flatMap((point, index) =>
      drawn[index] === null ? [] : [{ x: point.x, y: drawn[index]! }],
    ),
  ];

  return (
    <figure className="grid gap-3">
      <Plot label={label} x={x} y={y} onDraw={open ? draw : undefined}>
        {(scales) => {
          const path = line<Point>(
            (point) => scales.x(point.x),
            (point) => scales.y(point.y),
          );
          return (
            <>
              <path
                d={path(open ? known : [...known, ...real]) ?? ""}
                fill="none"
                stroke="var(--chart-1)"
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {mine.length > 1 && (
                <path
                  d={path(mine) ?? ""}
                  fill="none"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              )}
              {open &&
                real.map((point, index) => (
                  <Handle
                    key={point.x}
                    name={`${x.name} ${shown(x, point.x)}`}
                    at={{ x: scales.x(point.x), y: scales.y(drawn[index] ?? start.y) }}
                    value={drawn[index] ?? start.y}
                    placed={drawn[index] !== null}
                    axis={y}
                    color="var(--chart-2)"
                    onChange={(value) => setDrawn(drawn.with(index, value))}
                  />
                ))}
            </>
          );
        }}
      </Plot>
      {open ? (
        <>
          <figcaption className="text-sm text-muted-foreground">{text("drawHelp")}</figcaption>
          <Button
            disabled={drawn.includes(null)}
            onClick={() => {
              setDone(true);
              onDone(drawn as number[]);
            }}
          >
            {text("guessConfirm")}
          </Button>
        </>
      ) : (
        <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Key color="var(--chart-1)" name={text("realLine")} />
          {mine.length > 1 && <Key color="var(--chart-2)" name={text("yourLine")} dashed />}
        </figcaption>
      )}
    </figure>
  );
}
