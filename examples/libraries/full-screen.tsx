import { useState } from "react";
import { FullScreen } from "@/blocks/full-screen.tsx";
import { useAttempt } from "@/lesson/index.ts";
import { page } from "./page.tsx";

const PLACES = [
  { left: "20%", top: "30%" },
  { left: "75%", top: "60%" },
  { left: "45%", top: "75%" },
];

/** A small game. Places in percent and `full-screen:` fit it to both sizes. */
function CatchTheDot() {
  const { finish } = useAttempt();
  const [caught, setCaught] = useState(0);
  const place = PLACES[caught];
  const press = () => {
    setCaught(caught + 1);
    if (caught + 1 === PLACES.length) finish();
  };
  return (
    <div className="relative h-80 rounded-2xl bg-secondary full-screen:h-full full-screen:rounded-none">
      <p className="p-4 font-bold tabular-nums">
        {caught} of {PLACES.length} caught
      </p>
      {place && (
        <button
          aria-label="Dot"
          onClick={press}
          style={place}
          className="absolute size-12 -translate-1/2 rounded-full bg-info outline-none focus-visible:ring-3 focus-visible:ring-foreground"
        />
      )}
    </div>
  );
}

export default page(
  "Full screen",
  <FullScreen label="Catch the dot">
    <CatchTheDot />
  </FullScreen>,
);
