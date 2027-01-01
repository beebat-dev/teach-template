import { useState } from "react";
import { hierarchy, tree as layout } from "d3-hierarchy";
import { linkHorizontal } from "d3-shape";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { Pick } from "./pick.tsx";
import { widthOf } from "./plot.tsx";

/** Each name is different. */
export type Branch = { name: string; branches?: Branch[] };

const ROW = 46;
const GAP = 44;

/** A tree that grows to the right. Choosing a branch folds or unfolds it. */
export function Tree({ label, root }: { label: string; root: Branch }) {
  const [folded, setFolded] = useState<string[]>([]);
  const top = hierarchy(root, ({ name, branches }) => (folded.includes(name) ? [] : branches));
  const placed = layout<Branch>().nodeSize([ROW, 1])(top);
  const nodes = placed.descendants();
  const widths = Array.from({ length: placed.height + 1 }, (_, depth) =>
    Math.max(
      ...nodes
        .filter((node) => node.depth === depth)
        .map(({ data }) => widthOf(data.name) + (data.branches ? 54 : 30)),
    ),
  );
  const left = widths.map((_, depth) =>
    widths.slice(0, depth).reduce((sum, width) => sum + width + GAP, 0),
  );
  const highest = Math.min(...nodes.map(({ x }) => x));
  const height = Math.max(...nodes.map(({ x }) => x)) - highest + ROW;
  const middle = (x: number) => x - highest + ROW / 2;
  const link = linkHorizontal<unknown, [number, number]>();

  const toggle = (name: string) =>
    setFolded(folded.includes(name) ? folded.filter((each) => each !== name) : [...folded, name]);

  return (
    <div className="overflow-x-auto p-1">
      <ul
        aria-label={label}
        className="relative"
        style={{ width: left.at(-1)! + widths.at(-1)!, height }}
      >
        <svg aria-hidden className="absolute size-full">
          {placed.links().map(({ source, target }) => (
            <path
              key={target.data.name}
              d={
                link({
                  source: [left[source.depth]! + widths[source.depth]!, middle(source.x)],
                  target: [left[target.depth]!, middle(target.x)],
                }) ?? ""
              }
              className="fill-none stroke-border stroke-2"
            />
          ))}
        </svg>
        {nodes.map(({ data: { name, branches }, depth, x }) => (
          <li
            key={name}
            className="absolute flex"
            style={{ left: left[depth], width: widths[depth], top: middle(x) - 18, height: 36 }}
          >
            {branches ? (
              <Pick
                aria-pressed={undefined}
                aria-expanded={!folded.includes(name)}
                onClick={() => toggle(name)}
                className="flex w-full items-center justify-between gap-1 whitespace-nowrap"
              >
                {name}
                {folded.includes(name) ? (
                  <IconPlus aria-hidden className="size-4" />
                ) : (
                  <IconMinus aria-hidden className="size-4" />
                )}
              </Pick>
            ) : (
              <span className="w-full rounded-xl border-2 border-border bg-card px-3 py-1.5 text-sm leading-tight whitespace-nowrap">
                {name}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
