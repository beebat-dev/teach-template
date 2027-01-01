import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { IconBookmarkFilled, IconCheck, IconLockFilled, IconStarFilled } from "@tabler/icons-react";
import { cn } from "cn";
import { Dialog } from "@/ui/dialog.tsx";
import { useData, useLabel, useProgress } from "./context.tsx";
import type { LessonFile, Stage } from "./data.ts";

/** Leads to a lesson or a stage of the map, or without both to a new lesson. */
export type NextQuestion = { question: string; lesson?: string; stage?: string };

type Mark = "this" | "finished" | "ready" | "later";

const NODES: Record<Mark, { icon: typeof IconCheck; tone: string }> = {
  this: { icon: IconBookmarkFilled, tone: "bg-info border-info-edge text-info-foreground" },
  finished: { icon: IconCheck, tone: "bg-primary border-primary-edge text-primary-foreground" },
  ready: { icon: IconStarFilled, tone: "bg-star border-[#d9a400] text-[#4a3600]" },
  later: { icon: IconLockFilled, tone: "bg-muted border-edge text-muted-foreground" },
};

/** How far each round mark stands to the right, in turn, so that the path winds. */
const BENDS = ["ml-0", "ml-5 sm:ml-9", "ml-8 sm:ml-16", "ml-5 sm:ml-9"];

type Entry = {
  key: string;
  mark: Mark;
  /** The question of this lesson that leads here, or the question that the lesson answers. */
  question: string;
  asked: boolean;
  note: string;
  /** What the result names when the person chooses the entry. */
  value?: string;
};

function NodeMark({ mark, place }: { mark: Mark; place: number }) {
  const { icon: Icon, tone } = NODES[mark];
  return (
    <span aria-hidden className={cn("block w-14 shrink-0 self-center", BENDS[place % 4])}>
      <span className={cn("grid size-14 place-items-center rounded-full border-b-[6px]", tone)}>
        <Icon className="size-7" />
      </span>
    </span>
  );
}

function EntryCard({ entry }: { entry: Entry }) {
  const body = (
    <>
      <span className={cn(entry.asked ? "text-base font-extrabold" : "font-bold")}>
        {entry.question}
      </span>
      <span className="text-sm font-bold opacity-75">{entry.note}</span>
    </>
  );
  if (!entry.value) {
    return <div className="grid flex-1 gap-0.5 self-center px-4 py-2">{body}</div>;
  }
  return (
    <Radio.Root
      value={entry.value}
      nativeButton
      render={<button />}
      className={cn(
        "press grid min-w-0 flex-1 gap-0.5 rounded-2xl border-border bg-card px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40 data-checked:border-info data-checked:bg-info-soft data-checked:text-info-ink",
        entry.asked && "border-info/60",
      )}
    >
      {body}
    </Radio.Root>
  );
}

function useEntries(next: NextQuestion[]) {
  const data = useData();
  const label = useLabel();
  const { lessons } = data.map;
  const finished = new Set(
    lessons.filter(({ id, state }) => state === "finished" || id === data.lesson).map((l) => l.id),
  );
  const concept = (id: string) => lessons.find((lesson) => lesson.id === id)?.concept ?? id;

  const entryOf = (lesson: LessonFile["map"]["lessons"][number]): Entry => {
    const { id, question } = lesson;
    if (id === data.lesson) {
      return { key: id, mark: "this", question, asked: false, note: label("thisLesson") };
    }
    if (finished.has(id)) {
      return { key: id, mark: "finished", question, asked: false, note: label("finished") };
    }
    const before = lesson.after.filter((earlier) => !finished.has(earlier)).map(concept);
    const asked = next.find((entry) => entry.lesson === id);
    return {
      key: id,
      mark: before.length ? "later" : "ready",
      question: asked?.question ?? question,
      asked: asked !== undefined,
      note: before.length
        ? label("after", { lessons: new Intl.ListFormat(data.language).format(before) })
        : label("canFollow"),
      value: id,
    };
  };
  const leadingOn = (questions: NextQuestion[], note: string): Entry[] =>
    questions.map(({ question }) => ({
      key: question,
      mark: "ready",
      question,
      asked: true,
      note,
      value: question,
    }));

  const ofStage = (stage?: Stage) => [
    ...lessons.filter((lesson) => lesson.stage === stage?.id).map(entryOf),
    ...leadingOn(
      next.filter((entry) => !entry.lesson && stage && entry.stage === stage.id),
      stage?.name ?? "",
    ),
  ];
  return [...(data.map.stages ?? []), undefined].map((stage) => ({
    stage,
    entries: [
      ...ofStage(stage),
      ...(stage
        ? []
        : leadingOn(
            next.filter((entry) => !entry.lesson && !entry.stage),
            label("newLesson"),
          )),
    ],
  }));
}

function Stages({ parts }: { parts: { stage?: Stage; entries: Entry[] }[] }) {
  return parts
    .filter(({ stage, entries }) => stage || entries.length)
    .map(({ stage, entries }) => (
      <div key={stage?.id ?? ""} className="grid gap-3">
        {stage && (
          <div className="rounded-2xl bg-secondary px-4 py-3">
            <h4 className="font-extrabold">{stage.name}</h4>
            <p className="text-sm text-muted-foreground">{stage.goal}</p>
          </div>
        )}
        <ol className="grid gap-3">
          {entries.map((entry, place) => (
            <li
              key={entry.key}
              aria-current={entry.mark === "this" ? "step" : undefined}
              className="flex gap-3"
            >
              <NodeMark mark={entry.mark} place={place} />
              <EntryCard entry={entry} />
            </li>
          ))}
        </ol>
      </div>
    ));
}

/** The map as a path. The person chooses what comes next on it. */
export function Path({ next, labelledBy }: { next: NextQuestion[]; labelledBy: string }) {
  const { progress, state } = useProgress();
  return (
    <RadioGroup
      aria-labelledby={labelledBy}
      value={state.next ?? ""}
      onValueChange={(value) => progress.update({ next: value as string })}
      className="grid gap-6"
    >
      <Stages parts={useEntries(next)} />
    </RadioGroup>
  );
}

export function MadeOn() {
  const { language, map } = useData();
  const label = useLabel();
  const date = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" });
  return (
    <span className="text-sm text-muted-foreground">
      {label("madeOn", { date: date.format(new Date(map.made)) })}
    </span>
  );
}

/** The same map to look at, over the page. */
export function MapDialog() {
  const { name } = useData();
  const label = useLabel();
  const parts = useEntries([]).map(({ stage, entries }) => ({
    stage,
    entries: entries.map((entry) => ({ ...entry, value: undefined })),
  }));
  // The helper serves only the lesson itself, so the map page can be opened only from disk.
  const hasMapPage = location.protocol === "file:";
  return (
    <Dialog title={name} close={label("close")} trigger={label("openMap")}>
      <Stages parts={parts} />
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <MadeOn />
        {hasMapPage && (
          <a
            href="map.html"
            className="text-sm font-bold text-info-ink underline underline-offset-4"
          >
            {label("mapPage")}
          </a>
        )}
      </p>
    </Dialog>
  );
}
