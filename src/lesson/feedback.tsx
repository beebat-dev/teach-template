import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

type Mood = "happy" | "asking" | "telling";

const EYES: Record<Exclude<Mood, "happy">, { dx: number; y: number; mouth: string }> = {
  asking: { dx: 1.5, y: 23.5, mouth: "M38 38 H46" },
  telling: { dx: 0, y: 27, mouth: "M36 37 Q41 41 47 37" },
};

function Bookworm({ mood }: { mood: Mood }) {
  const still = useReducedMotion();
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 80 80"
      className="size-15 shrink-0"
      initial={!still && { y: 10, scale: 0.8 }}
      animate={
        mood === "happy"
          ? { y: [10, -8, 0, -4, 0], scale: 1 }
          : { y: 0, scale: 1, rotate: mood === "asking" ? [0, -6, 0] : 0 }
      }
      transition={{ duration: 0.7 }}
    >
      <path
        d="M6 62 Q23 54 40 62 Q57 54 74 62 V74 Q57 66 40 74 Q23 66 6 74Z"
        fill="var(--chart-1)"
      />
      <path d="M40 62V74" stroke="#fff" strokeWidth="2" />
      <g fill="none" strokeLinecap="round">
        <path d="M22 60 C22 44 34 50 36 40" stroke="#46a302" strokeWidth="13" />
        <path d="M22 60 C22 44 34 50 36 40" stroke="#79d32a" strokeWidth="9" />
        <path d="M34 12 L30 4 M48 11 L53 4" stroke="#46a302" strokeWidth="3" />
      </g>
      <circle cx="30" cy="4" r="3" fill="var(--star)" />
      <circle cx="53" cy="4" r="3" fill="var(--star)" />
      <circle cx="41" cy="28" r="19" fill="#79d32a" stroke="#46a302" strokeWidth="2.5" />
      {mood === "happy" ? (
        <>
          <path
            d="M29 27 Q33.5 21 38 27 M45 27 Q49.5 21 54 27"
            fill="none"
            stroke="#173300"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M34 34 Q41 43 49 34Z" fill="#173300" />
        </>
      ) : (
        <>
          <circle cx="34" cy="26" r="6.5" fill="#fff" />
          <circle cx="49" cy="26" r="6.5" fill="#fff" />
          <circle cx={34 + EYES[mood].dx} cy={EYES[mood].y} r="3.2" fill="#173300" />
          <circle cx={49 + EYES[mood].dx} cy={EYES[mood].y} r="3.2" fill="#173300" />
          <path
            d={EYES[mood].mouth}
            fill="none"
            stroke="#173300"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      )}
    </motion.svg>
  );
}

const COLORS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--star"];
const PIECES = Array.from({ length: 18 }, (_, index) => {
  const angle = (index / 18) * Math.PI * 2;
  const distance = 50 + (index % 4) * 22;
  return {
    color: COLORS[index % COLORS.length],
    x: Math.cos(angle) * distance * 1.6,
    y: Math.sin(angle) * distance + 30,
  };
});

function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute top-8 left-10">
      {PIECES.map(({ color, x, y }, index) => (
        <motion.i
          key={index}
          className="absolute size-2.5 rounded-[3px]"
          style={{ background: `var(${color})` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x, y, opacity: 0, rotate: 200, scale: 0.6 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}

const TONES: Record<Mood, string> = {
  happy: "bg-success-soft text-success-ink",
  asking: "bg-info-soft text-info-ink",
  telling: "bg-warning-soft text-warning-ink",
};

type FeedbackProps = {
  /** `happy` confirms, `asking` asks something smaller, `telling` gives a hint or an answer. */
  mood: Mood;
  title?: ReactNode;
  children?: ReactNode;
  /** Only for the right answer to the question of a segment. */
  confetti?: boolean;
};

/** The bookworm with a hint or a reaction. It is the only place where the bookworm appears. */
export function Feedback({ mood, title, children, confetti }: FeedbackProps) {
  const still = useReducedMotion();
  return (
    <motion.div
      role="status"
      initial={!still && { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative grid grid-cols-[auto_1fr] items-center gap-3 rounded-2xl p-4 sm:flex sm:items-start",
        TONES[mood],
      )}
    >
      {confetti && <Confetti />}
      <Bookworm mood={mood} />
      <div className="contents min-w-0 flex-1 gap-2 self-center sm:grid">
        {title && <b>{title}</b>}
        <div className={cn("grid min-w-0 gap-2 empty:hidden", title && "max-sm:col-span-full")}>
          {children}
        </div>
      </div>
    </motion.div>
  );
}
