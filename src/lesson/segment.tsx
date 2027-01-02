import { type ReactNode, useState } from "react";
import { IconArrowRight, IconBook2, IconZoomInFilled } from "@tabler/icons-react";
import { Button } from "@/ui/button.tsx";
import { SegmentContext, TaskContext, useLabel, useProgress, useSegment } from "./context.tsx";
import { answerOf, type DrawnGuess, type Guess, GuessStep, type PickedGuess } from "./guess.tsx";
import { Panel, Step, Tag, WayOut } from "./parts.tsx";
import { type Question, QuestionStep } from "./question.tsx";

type Attempt = {
  /** What the person tries. It reports through useAttempt. */
  do: ReactNode;
  /** What to do before the explanation can follow. */
  todo: string;
  /** What the try shows, when it has an answer to show. */
  answer?: ReactNode;
};

export type SegmentProps = {
  id: string;
  title: string;
  minutes: number;
  explain: ReactNode;
  question: Question;
  /** The optional step that goes deeper. Its time is not part of `minutes`. */
  deeper: { title: string; body: ReactNode };
} & ({ guess: PickedGuess; attempt: Attempt } | { guess: DrawnGuess; attempt?: never });

function AttemptStep({ attempt }: { attempt: Attempt }) {
  const { state, update } = useSegment();
  const label = useLabel();
  return (
    <Panel>
      <Tag>{label("tryTag")}</Tag>
      <TaskContext value={attempt.todo}>{attempt.do}</TaskContext>
      {state.attempt === "shown" && <div>{attempt.answer}</div>}
      {!state.attempt && (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!state.tried} onClick={() => update({ attempt: "done" })}>
            {label("tryDone")}
            <IconArrowRight />
          </Button>
          {!state.tried && (
            <>
              <span className="text-sm text-muted-foreground">{attempt.todo}</span>
              <WayOut
                onShow={attempt.answer ? () => update({ attempt: "shown" }) : undefined}
                onSkip={() => update({ attempt: "skipped" })}
              />
            </>
          )}
        </div>
      )}
    </Panel>
  );
}

function ExplainStep({ guess, children }: { guess: Guess; children: ReactNode }) {
  const { state, update } = useSegment();
  const label = useLabel();
  const made = state.guess;
  return (
    <div className="grid gap-4 rounded-2xl border-2 border-info/40 bg-info-soft/40 p-5 sm:p-6 [&_p_b]:text-info-ink">
      <h3 className="flex items-center gap-2 text-lg text-info-ink">
        <IconBook2 aria-hidden />
        {label("explainTitle")}
      </h3>
      {typeof made === "object" && (
        <p className="font-bold">
          {made.right
            ? label("guessRight", { guess: made.text })
            : label("guessWrong", { guess: made.text, answer: answerOf(guess) })}
        </p>
      )}
      {children}
      {!state.explained && (
        <Button onClick={() => update({ explained: true })}>
          {label("explainDone")}
          <IconArrowRight />
        </Button>
      )}
    </div>
  );
}

export function SegmentView({ segment }: { segment: SegmentProps }) {
  return (
    <SegmentContext value={segment.id}>
      <Steps segment={segment} />
    </SegmentContext>
  );
}

function DeeperStep({ title, body }: SegmentProps["deeper"]) {
  const { id, state } = useSegment();
  const { progress } = useProgress();
  const label = useLabel();
  return (
    <Panel className="border-dashed">
      <p className="text-sm font-bold text-muted-foreground">{label("optional")}</p>
      {state.deeper ? (
        <>
          <h3 className="text-lg">{title}</h3>
          {body}
        </>
      ) : (
        <Button
          variant="outline"
          className="h-auto max-w-full py-2 text-left whitespace-normal"
          onClick={() => progress.openDeeper(id)}
        >
          <IconZoomInFilled />
          {title}
        </Button>
      )}
    </Panel>
  );
}

function Steps({ segment }: { segment: SegmentProps }) {
  const { state } = useSegment();
  const { progress, state: page } = useProgress();
  const label = useLabel();
  const { guess, attempt, explain, question } = segment;

  const steps = [{ name: "guess", step: <GuessStep guess={guess} /> }];
  if (state.guess && attempt) steps.push({ name: "try", step: <AttemptStep attempt={attempt} /> });
  if (state.attempt)
    steps.push({ name: "explain", step: <ExplainStep guess={guess}>{explain}</ExplainStep> });
  if (state.explained) steps.push({ name: "question", step: <QuestionStep question={question} /> });
  const [atFirst] = useState(steps.length);
  return (
    <>
      {steps.map(({ name, step }, index) => (
        <Step key={name} appears={index >= atFirst}>
          {step}
        </Step>
      ))}
      {state.end && <DeeperStep {...segment.deeper} />}
      {state.end && (
        <Button onClick={() => progress.go(page.at + 1)}>
          {label("nextSegment")}
          <IconArrowRight />
        </Button>
      )}
    </>
  );
}
