import { useState } from "react";
import { Flow } from "@/blocks/flow.tsx";
import { page } from "./page.tsx";

const boxes = { sea: "Sea", cloud: "Cloud", rain: "Rain", river: "River" };
const arrows: [string, string, string?][] = [
  ["sea", "cloud", "rises"],
  ["cloud", "rain", "cools"],
  ["rain", "river"],
  ["river", "sea"],
];

function Water() {
  const [picked, setPicked] = useState<keyof typeof boxes>("sea");
  return (
    <>
      <Flow
        label="The way of water"
        boxes={boxes}
        arrows={arrows}
        picked={picked}
        onPick={(id) => setPicked(id as keyof typeof boxes)}
      />
      <p>Picked: {boxes[picked]}</p>
    </>
  );
}

export default page("Flow", <Water />);
