import { useState } from "react";
import { Slider } from "@/ui/slider.tsx";
import { page } from "./page.tsx";

function Speed() {
  const [speed, setSpeed] = useState(5);
  return (
    <>
      <output className="text-2xl font-extrabold">Speed {speed}</output>
      <Slider aria-label="Speed" min={0} max={10} value={speed} onValueChange={setSpeed} />
    </>
  );
}

export default page("Controls", <Speed />);
