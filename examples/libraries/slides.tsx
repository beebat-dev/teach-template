import { type ReactNode, useState } from "react";
import { motion } from "motion/react";
import { Slides } from "@/blocks/slides.tsx";
import { Slider } from "@/ui/slider.tsx";
import { page } from "./page.tsx";

const LOW = 170;
const HIGH = 90;
const BED = 220;
const SLOW = { duration: 0.8 };

type LockProps = { label: string; boat: number; level: number; open?: "lower" | "upper" };

/** The same picture on the first four slides, so the boat, the water and the gates move in it. */
function Lock({ label, boat, level, open }: LockProps) {
  const gate = (name: "lower" | "upper", x: number, height: number, raised: number) => (
    <motion.rect
      x={x - 4}
      y={HIGH - 15}
      width={8}
      height={height}
      initial={false}
      animate={{ y: open === name ? -raised : 0 }}
      transition={SLOW}
      className="fill-muted-foreground"
    />
  );
  return (
    <svg viewBox="0 0 560 240" role="img" aria-label={label} className="w-full">
      <g fill="var(--chart-1)" opacity={0.45}>
        <rect y={LOW} width={201} height={BED - LOW} />
        <motion.rect
          x={200}
          y={HIGH}
          width={161}
          height={BED - HIGH}
          initial={false}
          animate={{ scaleY: (BED - level) / (BED - HIGH) }}
          transition={SLOW}
          style={{ originY: 1 }}
        />
        <rect x={360} y={HIGH} width={200} height={50} />
      </g>
      <path d="M0 220H360V130H560V250H0Z" className="fill-border" />
      {gate("lower", 200, 145, 115)}
      {gate("upper", 360, 55, 90)}
      <motion.path
        d="M-40 -14H40L30 10H-30ZM-22 -14V-32H6V-14Z"
        initial={false}
        animate={{ x: boat, y: level }}
        transition={SLOW}
        className="fill-foreground"
      />
    </svg>
  );
}

/** Another picture, which the person operates. */
function Stairs() {
  const [locks, setLocks] = useState(3);
  const wide = 560 / (locks + 1);
  const steps = Array.from({ length: locks + 1 }, (_, step) => step);
  return (
    <div className="grid gap-3 full-screen:h-full full-screen:grid-rows-[minmax(0,1fr)_auto_auto]">
      <svg
        className="full-screen:size-full"
        viewBox="0 30 560 200"
        role="img"
        aria-label={`A hill, locks: ${locks}`}
      >
        {steps.map((step) => (
          <g key={step} transform={`translate(${step * wide} ${200 - step * 30})`}>
            <rect y={-16} width={wide} height={16} fill="var(--chart-1)" opacity={0.45} />
            <rect width={wide} height={240} className="fill-border" />
          </g>
        ))}
      </svg>
      <output className="font-bold">Locks: {locks}</output>
      <Slider aria-label="Locks" min={1} max={5} value={locks} onValueChange={setLocks} />
    </div>
  );
}

const stage = (lock: LockProps, text: ReactNode) => ({ picture: <Lock {...lock} />, text });

export default page(
  "Slides",
  <Slides
    label="How a lock lifts a boat"
    slides={[
      stage(
        { label: "The boat is below the lock", boat: 80, level: LOW, open: "lower" },
        <p>The canal goes on higher up. The lower gate is open for the boat.</p>,
      ),
      stage(
        { label: "The boat is in the lock", boat: 280, level: LOW },
        <p>The boat is inside, and both gates are closed.</p>,
      ),
      stage(
        { label: "The boat is lifted", boat: 280, level: HIGH },
        <p>Water flows in from above and lifts the boat.</p>,
      ),
      stage(
        { label: "The boat leaves the lock", boat: 470, level: HIGH, open: "upper" },
        <p>The water is equally high on both sides, so the upper gate can open.</p>,
      ),
      { picture: <Stairs />, text: <p>A higher hill takes more locks, one after the other.</p> },
    ]}
  />,
  "explanation",
);
