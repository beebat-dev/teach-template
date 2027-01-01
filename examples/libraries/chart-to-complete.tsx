import { useState } from "react";
import { CompleteChart } from "@/blocks/complete-chart.tsx";
import { page } from "./page.tsx";

const known = [
  { x: 1950, y: 25 },
  { x: 1970, y: 37 },
  { x: 1990, y: 53 },
];
const real = [
  { x: 2000, y: 61 },
  { x: 2010, y: 70 },
  { x: 2020, y: 78 },
];

function People() {
  const [drawn, setDrawn] = useState<number[]>();
  return (
    <>
      <CompleteChart
        label="People on Earth"
        known={known}
        real={real}
        x={{ name: "Year", from: 1950, to: 2020, show: String }}
        y={{ name: "Hundred million", from: 0, to: 100, step: 1 }}
        onDone={setDrawn}
      />
      {drawn && <p>You drew {drawn.join(", ")}</p>}
    </>
  );
}

export default page("A line to complete", <People />);
