import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  IconArrowLeft,
  IconChevronDown,
  IconChevronRight,
  IconClock,
  IconPlayerSkipForwardFilled,
} from "@tabler/icons-react";
import { Button } from "@/ui/button.tsx";
import { Progress } from "@/ui/progress.tsx";
import { useData, useLabel, useProgress } from "./context.tsx";
import { End, type Source } from "./end.tsx";
import { MapDialog, type NextQuestion } from "./path.tsx";
import { type SegmentProps, SegmentView } from "./segment.tsx";

export type LessonProps = {
  /** One or two sentences that make a person want to know the answer. */
  intro: ReactNode;
  /** Three or four segments. */
  children: ReactElement<SegmentProps>[];
  /** The question that the person answers in their own words. */
  open: string;
  /** What a good answer to `open` mentions. */
  points: string[];
  sandbox: ReactNode;
  next: [NextQuestion, NextQuestion] | [NextQuestion, NextQuestion, NextQuestion];
  sources: Source[];
  endMinutes: number;
};

/** Holds one segment. `Lesson` reads its props and shows one segment at a time. */
export const Segment: (props: SegmentProps) => null = () => null;

/** The pictures, sounds and videos beside the page that the browser could not load. */
function useMissingFiles() {
  const [missing, setMissing] = useState<string[]>([]);
  // A layout effect listens before the first file can fail.
  useLayoutEffect(() => {
    const note = ({ target }: Event) => {
      if (!(target instanceof Element)) return;
      const address = target.getAttribute("src") ?? target.getAttribute("href");
      if (!address?.startsWith("assets/")) return;
      const file = decodeURIComponent(address);
      setMissing((files) => (files.includes(file) ? files : [...files, file]));
    };
    // This event does not bubble, so only a capturing listener gets it here.
    document.addEventListener("error", note, true);
    return () => document.removeEventListener("error", note, true);
  }, []);
  return missing;
}

/** The bar that stays at the top: how far the lesson is, and the ways back and past a segment. */
function Bar({ segments }: { segments: SegmentProps[] }) {
  const { progress, state } = useProgress();
  const label = useLabel();
  const missing = useMissingFiles();
  const segment = segments[state.at];
  const skipSegment = () => {
    progress.updateSegment(segment!.id, { tooEasy: true });
    progress.go(state.at + 1);
  };
  return (
    <div className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center gap-x-3 gap-y-1 bg-background/95 max-sm:gap-x-0 px-4 py-3 backdrop-blur">
      {state.at > 0 && (
        <Button variant="ghost" size="sm" onClick={() => progress.go(state.at - 1)}>
          <IconArrowLeft />
          <span className="max-sm:sr-only">{label("back")}</span>
        </Button>
      )}
      <Progress
        className="max-sm:order-last max-sm:basis-full"
        label={label("progress")}
        value={(state.at / segments.length) * 100}
      />
      {segment && (
        <>
          <span className="text-sm font-bold text-muted-foreground tabular-nums max-sm:mr-auto">
            {label("position", { n: state.at + 1, total: segments.length })}
          </span>
          {!state.segments[segment.id]?.end && (
            <Button variant="ghost" size="sm" onClick={skipSegment}>
              {label("tooEasy")}
              <IconPlayerSkipForwardFilled />
            </Button>
          )}
        </>
      )}
      <p
        role="status"
        className="order-last max-h-24 basis-full overflow-y-auto text-sm break-words empty:hidden"
      >
        {missing.length > 0 && label("missingFiles", { files: missing.join(", ") })}
      </p>
    </div>
  );
}

/** Says where the person is: the subject, the stage and the lesson. */
function Top() {
  const { name, stage, lesson, map } = useData();
  const places = [
    name,
    map.stages?.find(({ id }) => id === stage)?.name,
    map.lessons.find(({ id }) => id === lesson)?.question,
  ].filter((place) => place !== undefined);
  return (
    <header className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-muted-foreground">
      {places.map((place, index) => (
        <span key={place} className="flex items-center gap-2">
          {index > 0 && <IconChevronRight aria-hidden className="size-4" />}
          {place}
        </span>
      ))}
      <span className="ml-auto">
        <MapDialog />
      </span>
    </header>
  );
}

type OpeningProps = { intro: ReactNode; segments: SegmentProps[]; endMinutes: number };

function Opening({ intro, segments, endMinutes }: OpeningProps) {
  const { lesson, map } = useData();
  const label = useLabel();
  const parts = [...segments, { id: "end", title: label("endTitle"), minutes: endMinutes }];
  const total = parts.reduce((sum, { minutes }) => sum + minutes, 0);
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl">{map.lessons.find(({ id }) => id === lesson)?.question}</h1>
      <div className="text-lg text-muted-foreground">{intro}</div>
      <details className="unfold group rounded-3xl border-2 border-border bg-card has-[summary:focus-visible]:border-ring has-[summary:focus-visible]:ring-3 has-[summary:focus-visible]:ring-ring/40">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none sm:px-5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-info-soft text-info-ink"
          >
            <IconClock className="size-6" />
          </span>
          <b className="text-base">{label("total", { n: total })}</b>
          <span className="ml-auto text-sm whitespace-nowrap text-muted-foreground">
            {label("steps", { n: parts.length })}
          </span>
          <IconChevronDown
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <ol className="mx-4 border-t-2 border-border pt-2 pb-3 sm:mx-5">
          {parts.map(({ id, title, minutes }, index) => (
            <li
              key={id}
              aria-current={index === 0 ? "step" : undefined}
              className="group/step relative flex items-center gap-3 py-2"
            >
              <span
                aria-hidden
                className="absolute top-1/2 left-5 h-full w-0.5 -translate-x-1/2 bg-border group-last/step:hidden"
              />
              <span aria-hidden className="relative grid w-10 shrink-0 place-items-center">
                <span className="grid size-7 place-items-center rounded-full bg-muted text-sm font-extrabold text-muted-foreground group-aria-[current=step]/step:bg-info group-aria-[current=step]/step:text-info-foreground">
                  {index + 1}
                </span>
              </span>
              <span className="group-aria-[current=step]/step:font-extrabold">{title}</span>
              <span className="ml-auto shrink-0 text-sm text-muted-foreground tabular-nums">
                {label("minutes", { n: minutes })}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

export function Lesson(props: LessonProps) {
  const { intro, endMinutes, children } = props;
  const { progress, state } = useProgress();
  const label = useLabel();
  const segments = Children.toArray(children)
    .filter((child): child is ReactElement<SegmentProps> => isValidElement(child))
    .map((child) => child.props);
  progress.setSegments(segments.map(({ id }) => id));
  const segment = segments[state.at];
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(state.at);
  useEffect(() => {
    if (shown.current === state.at) return;
    shown.current = state.at;
    title.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
  }, [state.at]);

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-4 pb-24">
      <Bar segments={segments} />
      <Top />
      <main className="grid gap-6">
        {state.at === 0 && <Opening intro={intro} segments={segments} endMinutes={endMinutes} />}
        <h2 ref={title} tabIndex={-1} className="text-2xl outline-none">
          {segment?.title ?? label("endTitle")}{" "}
          <span className="text-base font-bold whitespace-nowrap text-muted-foreground">
            {label("minutes", { n: segment?.minutes ?? endMinutes })}
          </span>
        </h2>
        {segment ? (
          <SegmentView key={segment.id} segment={segment} />
        ) : (
          <End ids={segments.map(({ id }) => id)} {...props} />
        )}
      </main>
    </div>
  );
}
