import "@shikijs/magic-move/style.css";
import { type ReactNode, useMemo, useState } from "react";
import { ShikiMagicMove } from "@shikijs/magic-move/react";
import { useReducedMotion } from "motion/react";
import { createHighlighterCoreSync, type LanguageRegistration } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import darkTheme from "shiki/themes/github-dark.mjs";
import lightTheme from "shiki/themes/github-light-high-contrast.mjs";
import { useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";
import { useDark } from "@/ui/use-dark.ts";

type CodeStepsProps = {
  /** From `shiki/langs/`, such as `import sql from "shiki/langs/sql.mjs"`. */
  language: LanguageRegistration[];
  /** The code at each step, and what to see in it. One step shows code that never changes. */
  steps: { code: string; note?: ReactNode }[];
  /** Called when the person has reached the last step. */
  onEnd?: () => void;
};

/** Code to read. From one step to the next the parts that stay move to their new place. */
export function CodeSteps({ language, steps, onEnd }: CodeStepsProps) {
  const text = useLabel();
  const dark = useDark();
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const highlighter = useMemo(
    () =>
      createHighlighterCoreSync({
        themes: [lightTheme, darkTheme],
        langs: [language],
        engine: createJavaScriptRegexEngine(),
      }),
    [language],
  );
  const go = (step: number) => {
    setAt(step);
    if (step === steps.length - 1) onEnd?.();
  };
  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto rounded-2xl bg-secondary p-4 [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-[15px] [&_pre]:leading-relaxed">
        <ShikiMagicMove
          highlighter={highlighter}
          lang={language.at(-1)!.name}
          theme={(dark ? darkTheme : lightTheme).name!}
          code={steps[at]!.code}
          options={{ duration: still ? 0 : 500 }}
        />
      </div>
      <div aria-live="polite">{steps[at]!.note}</div>
      {steps.length > 1 && (
        <div className="flex gap-3">
          <Button variant="outline" size="sm" disabled={at === 0} onClick={() => go(at - 1)}>
            {text("previousStep")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={at === steps.length - 1}
            onClick={() => go(at + 1)}
          >
            {text("nextStep")}
          </Button>
        </div>
      )}
    </div>
  );
}
