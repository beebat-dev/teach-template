import { type ReactNode, useId, useState } from "react";
import { Button } from "@/ui/button.tsx";
import { Options } from "@/ui/options.tsx";
import { Slider } from "@/ui/slider.tsx";
import { useLabel, useSegment } from "./context.tsx";
import { Panel, Tag, WayOut } from "./parts.tsx";

type ChoiceGuess = { ask: ReactNode; options: string[]; right: string };

type SliderGuess = {
  ask: ReactNode;
  slider: {
    min: number;
    max: number;
    step?: number;
    start: number;
    /** Turns the position into the text that is shown and recorded. */
    show: (position: number) => string;
  };
  right: (position: number) => boolean;
  answer: string;
};

/** The person guesses before the try. */
export type PickedGuess = ChoiceGuess | SliderGuess;

/** The person draws the guess, which is the try as well. `draw` reports it through useGuess. */
export type DrawnGuess = { ask: ReactNode; draw: ReactNode; answer: string };

export type Guess = PickedGuess | DrawnGuess;

export const answerOf = (guess: Guess) => ("options" in guess ? guess.right : guess.answer);

/** For a guess that the person draws: `make` records it in words and whether it was right. */
export function useGuess() {
  const { state, update } = useSegment();
  return {
    guess: typeof state.guess === "object" ? state.guess.text : undefined,
    /** True after the guess, and also after the person skipped it or asked for the answer. */
    settled: state.guess !== undefined,
    make: (text: string, right: boolean) =>
      update({ guess: { text, right }, tried: true, attempt: "done" }),
  };
}

/** For a try: `finish` says that the person has tried it, and the explanation can follow. */
export function useAttempt() {
  const { state, update } = useSegment();
  return { finished: state.tried === true, finish: () => update({ tried: true }) };
}

function PickGuess({ guess, askId }: { guess: PickedGuess; askId: string }) {
  const { state, update } = useSegment();
  const label = useLabel();
  const made = typeof state.guess === "object" ? state.guess.text : "";
  const settled = state.guess !== undefined;
  const [picked, setPicked] = useState(made);
  const [position, setPosition] = useState("slider" in guess ? guess.slider.start : 0);

  const confirm = () => {
    if ("options" in guess) {
      update({ guess: { text: picked, right: picked === guess.right } });
    } else {
      update({ guess: { text: guess.slider.show(position), right: guess.right(position) } });
    }
  };

  return (
    <>
      {"options" in guess ? (
        <Options
          labelledBy={askId}
          options={guess.options}
          value={picked}
          onPick={setPicked}
          disabled={settled}
        />
      ) : (
        <>
          <output className="text-4xl font-extrabold text-info-ink tabular-nums">
            {made || guess.slider.show(position)}
          </output>
          <Slider
            aria-label={label("guessTag")}
            min={guess.slider.min}
            max={guess.slider.max}
            step={guess.slider.step ?? 1}
            value={position}
            text={guess.slider.show}
            onValueChange={setPosition}
            disabled={settled}
          />
        </>
      )}
      {!settled && (
        <Button disabled={"options" in guess && !picked} onClick={confirm}>
          {label("guessConfirm")}
        </Button>
      )}
    </>
  );
}

export function GuessStep({ guess }: { guess: Guess }) {
  const { state, update } = useSegment();
  const label = useLabel();
  const askId = useId();
  const leave = (guessState: "shown" | "skipped") =>
    update({ guess: guessState, ...("draw" in guess && { attempt: guessState }) });
  return (
    <Panel>
      <Tag>{label("guessTag")}</Tag>
      <h3 id={askId} className="text-lg">
        {guess.ask}
      </h3>
      {"draw" in guess ? guess.draw : <PickGuess guess={guess} askId={askId} />}
      {typeof state.guess === "object" && !("draw" in guess) && (
        <p className="font-bold text-info-ink">
          {label("guessNoted", { guess: state.guess.text })}
        </p>
      )}
      {state.guess === "skipped" && <p className="text-muted-foreground">{label("skipped")}</p>}
      {state.guess === "shown" && (
        <p className="font-bold text-info-ink">
          {label("answerShown", { answer: answerOf(guess) })}
        </p>
      )}
      {!state.guess && <WayOut onShow={() => leave("shown")} onSkip={() => leave("skipped")} />}
    </Panel>
  );
}
