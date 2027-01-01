import { type ReactNode, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";
import { Button } from "@/ui/button.tsx";
import { useLabel } from "./context.tsx";

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-4 rounded-2xl border-2 bg-card p-5 sm:p-6", className)}>
      {children}
    </div>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="w-fit rounded-lg bg-accent px-2.5 text-sm font-extrabold text-accent-foreground">
      {children}
    </span>
  );
}

/** The two ways past a step. Without `onShow` there is no answer to show. */
export function WayOut({ onShow, onSkip }: { onShow?: () => void; onSkip: () => void }) {
  const label = useLabel();
  return (
    <div className="flex flex-wrap gap-2">
      {onShow && (
        <Button variant="ghost" size="sm" onClick={onShow}>
          {label("showAnswer")}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={onSkip}>
        {label("skip")}
      </Button>
    </div>
  );
}

/** A step that appears after the one before it, and then takes the focus. */
export function Step({ appears, children }: { appears: boolean; children: ReactNode }) {
  const element = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const entered = useRef(!appears);
  useEffect(() => {
    if (entered.current) return;
    entered.current = true;
    element.current?.focus({ preventScroll: true });
    element.current?.scrollIntoView({ behavior: still ? "instant" : "smooth", block: "start" });
  }, [still]);
  return (
    <motion.div
      ref={element}
      tabIndex={-1}
      initial={appears && !still && { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="scroll-mt-20 outline-none"
    >
      {children}
    </motion.div>
  );
}
