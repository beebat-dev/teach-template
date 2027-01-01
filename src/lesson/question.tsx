import { type ReactNode, useId, useState } from "react";
import { Button } from "@/ui/button.tsx";
import { Options } from "@/ui/options.tsx";
import { useLabel, useSegment } from "./context.tsx";
import { Feedback } from "./feedback.tsx";
import { Panel, WayOut } from "./parts.tsx";

type Choice = { options: string[]; right: string };

/** Four at least: with three, two wrong answers leave only the right one, and `worked` never shows. */
type WideChoice = { options: [string, string, string, string, ...string[]]; right: string };

/** An answer that the person types. `right` is the form that the page shows. */
type Typed = { typed: "text" | "number"; check: (answer: string) => boolean; right: string };

type Smaller = { ask: ReactNode; picture?: ReactNode; leads: ReactNode } & Choice;

export type Question = {
  ask: ReactNode;
  picture?: ReactNode;
  /** Shown after the right answer. */
  why: ReactNode;
  /** After the first wrong answer: a concrete case that leads to the right one. */
  smaller: Smaller;
  /** After the second. */
  hint: ReactNode;
  /** After the third. The page adds the right answer at its end. */
  worked: ReactNode;
} & (WideChoice | Typed);

const hash = (text: string) =>
  [...text].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7);

/** Always the same order for the same options, whatever place the right one had. */
const mixed = (options: string[]) => options.toSorted((a, b) => hash(a) - hash(b));

function SmallerQuestion({ smaller }: { smaller: Smaller }) {
  const { state, update } = useSegment();
  const label = useLabel();
  const askId = useId();
  const [picked, setPicked] = useState("");
  const pick = (option: string) => {
    setPicked(option);
    if (option === smaller.right) update({ smaller: true });
  };
  return (
    <Feedback mood="asking" title={label("smallerTitle")}>
      <p id={askId}>{smaller.ask}</p>
      {smaller.picture}
      <Options
        labelledBy={askId}
        options={smaller.options}
        value={state.smaller ? smaller.right : picked}
        onPick={pick}
        right={state.smaller && smaller.right}
        disabled={state.smaller}
      />
      {state.smaller ? (
        <p>
          <b>{label("smallerRight")}</b> {smaller.leads}
        </p>
      ) : (
        picked && <p>{label("smallerWrong")}</p>
      )}
    </Feedback>
  );
}

function Help({ question, celebrate }: { question: Question; celebrate: boolean }) {
  const { state } = useSegment();
  const label = useLabel();
  const wrong = state.wrong?.length ?? 0;
  if (state.end === "right" || state.end === "right after help") {
    return (
      <Feedback mood="happy" title={label("right")} confetti={celebrate}>
        <div>{question.why}</div>
      </Feedback>
    );
  }
  if (state.end === "shown") {
    return (
      <Feedback mood="telling" title={label("workedTitle")}>
        <div>{question.worked}</div>
        <b>{label("answerIs", { answer: question.right })}</b>
      </Feedback>
    );
  }
  if (wrong === 1) return <SmallerQuestion smaller={question.smaller} />;
  if (wrong === 2) {
    return (
      <Feedback mood="telling" title={label("hintTitle")}>
        <div>{question.hint}</div>
      </Feedback>
    );
  }
  return null;
}

export function QuestionStep({ question }: { question: Question }) {
  const { state, update } = useSegment();
  const label = useLabel();
  const askId = useId();
  const [given, setGiven] = useState("");
  const wrong = state.wrong ?? [];
  const over = state.end !== undefined;
  const revealed = over && state.end !== "skipped" ? question.right : undefined;
  const [celebrate, setCelebrate] = useState(false);

  const check = () => {
    const right = "options" in question ? given === question.right : question.check(given);
    if (right) {
      setCelebrate(true);
      update({ end: wrong.length ? "right after help" : "right" });
    } else if (wrong.length === 2) {
      update({ wrong: [...wrong, given], end: "shown" });
    } else {
      update({ wrong: [...wrong, given] });
    }
  };

  return (
    <Panel>
      <h3 id={askId} className="text-lg">
        {question.ask}
      </h3>
      {question.picture}
      {"options" in question ? (
        <Options
          labelledBy={askId}
          options={mixed(question.options)}
          value={revealed ?? given}
          onPick={setGiven}
          right={revealed}
          disabled={over}
        />
      ) : (
        <input
          aria-labelledby={askId}
          placeholder={label("typedAnswer")}
          inputMode={question.typed === "number" ? "decimal" : "text"}
          value={revealed ?? given}
          onChange={(event) => setGiven(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && given.trim() && check()}
          disabled={over}
          className="min-h-12 rounded-2xl border-2 border-input bg-background px-4 font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      )}
      {!over && (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!given.trim() || wrong.includes(given)} onClick={check}>
            {label("check")}
          </Button>
          <WayOut
            onShow={() => update({ end: "shown" })}
            onSkip={() => update({ end: "skipped" })}
          />
        </div>
      )}
      {state.end === "skipped" && <p className="text-muted-foreground">{label("skipped")}</p>}
      <Help question={question} celebrate={celebrate} />
    </Panel>
  );
}
