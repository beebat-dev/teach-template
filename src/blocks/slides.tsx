import type { KeyboardEvent, ReactNode } from "react";
import { useKept, useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";
import { FullScreen } from "./full-screen.tsx";

type Slide = {
  picture: ReactNode;
  /** One or two short sentences. */
  text: ReactNode;
};

type SlidesProps = {
  /** Names the slides. Two sets in one segment need different labels. */
  label: string;
  slides: [Slide, Slide, Slide, Slide?, Slide?, Slide?];
};

/** A chart of Recharts is an application, and it does not prevent the default of its keys. */
const TAKES_ARROWS =
  "input, textarea, select, [contenteditable], [role=slider], [role=application]";

/**
 * The stages of an explanation, one at a time. A picture that is the same component on the next
 * slide stays and gets its new props, so it can move to them.
 */
export function Slides({ label, slides }: SlidesProps) {
  const text = useLabel();
  const [kept, setAt] = useKept(label, 0);
  const last = slides.length - 1;
  // The set can have fewer slides than when the position was kept.
  const at = Math.min(kept, last);
  const slide = slides[at]!;
  const turn = (step: number) => setAt(Math.min(last, Math.max(0, at + step)));

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const taken = event.defaultPrevented || (event.target as Element).closest(TAKES_ARROWS);
    if (!step || taken || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    turn(step);
  };
  // A button with `disabled` loses the focus, and the arrow keys would stop on the last slide.
  const button = (name: "previousStep" | "nextStep", step: number, end: number) => (
    <Button
      variant="outline"
      size="sm"
      aria-disabled={at === end}
      className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      onClick={() => turn(step)}
    >
      {text(name)}
    </Button>
  );
  return (
    // The button for full screen has the focus when full screen begins, so its keys count as well.
    <div role="presentation" onKeyDown={onKeyDown}>
      <FullScreen label={label}>
        <div className="flex flex-col gap-4 full-screen:h-full full-screen:p-4 full-screen:pt-2">
          <div className="flex items-center justify-between gap-3 full-screen:pr-14 sm:full-screen:justify-center sm:full-screen:gap-6 sm:full-screen:pl-14">
            {button("previousStep", -1, 0)}
            <span className="font-bold text-muted-foreground tabular-nums">
              {at + 1} / {slides.length}
            </span>
            {button("nextStep", 1, last)}
          </div>
          <div className="full-screen:mt-auto full-screen:min-h-0 full-screen:overflow-auto full-screen:[&>svg]:size-full">
            {slide.picture}
          </div>
          <div aria-live="polite" className="full-screen:mb-auto">
            {slide.text}
          </div>
        </div>
      </FullScreen>
    </div>
  );
}
