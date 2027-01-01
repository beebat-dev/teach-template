import { useState } from "react";
import type { Board, Point } from "jsxgraph";
import { Geometry } from "@/blocks/geometry.tsx";
import { page } from "./page.tsx";

function draw(board: Board, color: (name: string) => string) {
  const look = { size: 6, fillColor: color("--chart-1"), strokeColor: color("--card") };
  const corners = (
    [
      ["A", 1, 1],
      ["B", 7, 1],
      ["C", 3, 4],
    ] as const
  ).map(([name, x, y]) => board.create("point", [x, y], { name, ...look }));
  board.create("polygon", corners, {
    fillColor: color("--chart-1"),
    fillOpacity: 0.15,
    borders: { strokeColor: color("--chart-1"), strokeWidth: 2 },
  });
}

function areaOf(board: Board) {
  const [a, b, c] = ["A", "B", "C"].map((name) => board.elementsByName[name] as Point);
  const twice = (b!.X() - a!.X()) * (c!.Y() - a!.Y()) - (c!.X() - a!.X()) * (b!.Y() - a!.Y());
  return Math.abs(twice) / 2;
}

function Triangle() {
  const [area, setArea] = useState(0);
  return (
    <>
      <Geometry
        label="A triangle"
        box={[0, 6, 9, 0]}
        draw={draw}
        onMove={(board) => setArea(areaOf(board))}
      />
      <p data-testid="area">Area {area.toFixed(2)}</p>
    </>
  );
}

export default page("Geometry", <Triangle />);
