import { useState } from "react";
import land from "world-atlas/land-110m.json";
import { WorldMap } from "@/blocks/world-map.tsx";
import { page } from "./page.tsx";

const places: { name: string; at: [number, number] }[] = [
  { name: "Lisbon", at: [-9.1, 38.7] },
  { name: "Cape Town", at: [18.4, -33.9] },
  { name: "Kozhikode", at: [75.8, 11.3] },
];

function Voyage() {
  const [picked, setPicked] = useState("Kozhikode");
  return (
    <>
      <WorldMap
        label="Ports of a voyage"
        land={land}
        places={places}
        routes={[["Lisbon", "Cape Town"]]}
        picked={picked}
        onPick={setPicked}
      />
      <p>Picked: {picked}</p>
    </>
  );
}

export default page("Map", <Voyage />);
