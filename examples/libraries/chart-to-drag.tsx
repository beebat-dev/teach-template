import { useState } from "react";
import { DragChart } from "@/blocks/drag-chart.tsx";
import { page } from "./page.tsx";

const days = ["Monday", "Tuesday", "Wednesday"];

function Cups() {
  const [cups, setCups] = useState([2, 4, 6]);
  const mean = cups.reduce((sum, each) => sum + each, 0) / cups.length;
  return (
    <>
      <DragChart
        label="Cups of tea"
        points={cups.map((y, x) => ({ name: days[x]!, x, y }))}
        onMove={(day, y) => setCups(cups.with(day, y))}
        x={{ name: "Day", from: 0, to: 2, at: [0, 1, 2], show: (day) => days[day]! }}
        y={{ name: "Cups", from: 0, to: 10, step: 1, show: (each) => `${each} cups` }}
      >
        {({ x, y }) => (
          <line
            x1={x(0)}
            x2={x(2)}
            y1={y(mean)}
            y2={y(mean)}
            stroke="var(--muted-foreground)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}
      </DragChart>
      <p>Mean: {mean.toFixed(1)} cups</p>
    </>
  );
}

export default page("A chart to drag", <Cups />);
