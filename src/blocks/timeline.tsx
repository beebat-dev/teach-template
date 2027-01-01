import { type ReactNode, useState } from "react";
import { scaleLinear } from "d3-scale";
import { useWidth, widthOf } from "./plot.tsx";
import { Pick } from "./pick.tsx";

type TimelineProps = {
  label: string;
  /** `at` is a number on the line, such as a year. `when` is how the page writes it. */
  events: { at: number; when: string; name: string; more?: ReactNode }[];
};

const LANE = 44;
const LINE = 28;

/** Events at their true distance from each other. Choosing one shows more about it. */
export function Timeline({ label, events }: TimelineProps) {
  const { box, width } = useWidth();
  const [picked, setPicked] = useState(0);
  const times = events.map(({ at }) => at);
  const across = scaleLinear([Math.min(...times), Math.max(...times)], [12, width - 12]);

  const taken: number[] = [];
  const places = events.map(({ at, name }) => {
    const wide = Math.min(widthOf(name) + 32, width);
    const left = Math.min(Math.max(across(at) - wide / 2, 0), width - wide);
    const free = taken.findIndex((end) => end + 8 <= left);
    const lane = free < 0 ? taken.length : free;
    taken[lane] = left + wide;
    return { x: across(at), left, wide, lane };
  });
  const ground = taken.length * LANE + 12;
  const ends = [times.indexOf(Math.min(...times)), times.indexOf(Math.max(...times))];
  const { when, name, more } = events[picked]!;

  return (
    <div className="grid gap-3">
      <div
        ref={box}
        role="group"
        aria-label={label}
        className="relative min-w-0"
        style={{ height: ground + LINE }}
      >
        <svg width={width} height={ground + LINE} aria-hidden className="absolute text-[13px]">
          <line x1={0} x2={width} y1={ground} y2={ground} className="stroke-border stroke-2" />
          {places.map(({ x, lane }, index) => (
            <g key={events[index]!.name}>
              <line
                x1={x}
                x2={x}
                y1={ground}
                y2={(taken.length - lane) * LANE - 8}
                className="stroke-border"
              />
              <circle
                cx={x}
                cy={ground}
                r={index === picked ? 7 : 5}
                className={index === picked ? "fill-info" : "fill-muted-foreground"}
              />
            </g>
          ))}
          {ends.map((index, end) => (
            <text
              key={end ? "last" : "first"}
              x={end ? width : 0}
              y={ground + 24}
              textAnchor={end ? "end" : "start"}
              className="fill-muted-foreground tabular-nums"
            >
              {events[index]!.when}
            </text>
          ))}
        </svg>
        {places.map(({ left, wide, lane }, index) => (
          <Pick
            key={events[index]!.name}
            picked={index === picked}
            onClick={() => setPicked(index)}
            aria-label={`${events[index]!.when} ${events[index]!.name}`}
            className="absolute h-9 truncate px-2"
            style={{ left, width: wide, top: (taken.length - lane - 1) * LANE }}
          >
            {events[index]!.name}
          </Pick>
        ))}
      </div>
      <div role="status" className="rounded-2xl bg-secondary p-4">
        <p className="font-bold">
          {when} {name}
        </p>
        {more}
      </div>
    </div>
  );
}
