import { type ReactNode, useId, useState } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { IconCopy, IconSend, IconStarFilled } from "@tabler/icons-react";
import { cn } from "cn";
import { type FeedbackState, pageFeedback } from "page-feedback";
import { Button } from "@/ui/button.tsx";
import { useData, useLabel, useProgress } from "./context.tsx";
import { Feedback } from "./feedback.tsx";
import type { Label } from "./labels.ts";
import { Panel, Tag } from "./parts.tsx";
import { type NextQuestion, Path } from "./path.tsx";
import { resultOf } from "./result.ts";

const FIELD =
  "w-full rounded-2xl border-2 border-input bg-background px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/40";

export type Source = { fact: string; title: string; url: string };

function OpenQuestion({ open, points }: { open: string; points: string[] }) {
  const { progress, state } = useProgress();
  const label = useLabel();
  const askId = useId();
  return (
    <Panel>
      <Tag>{label("openTag")}</Tag>
      <h3 id={askId} className="text-lg">
        {open}
      </h3>
      <textarea
        aria-labelledby={askId}
        rows={4}
        placeholder={label("openHint")}
        value={state.open ?? ""}
        onChange={(event) => progress.update({ open: event.target.value })}
        className={FIELD}
      />
      {state.compared ? (
        <Feedback mood="asking" title={label("compareTitle")}>
          <ul className="list-disc pl-5">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </Feedback>
      ) : (
        <Button onClick={() => progress.update({ compared: true })}>{label("compare")}</Button>
      )}
    </Panel>
  );
}

function NextStop({ next }: { next: NextQuestion[] }) {
  const { language, map } = useData();
  const label = useLabel();
  const askId = useId();
  const date = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" });
  return (
    <Panel>
      <Tag>{label("nextTag")}</Tag>
      <h3 id={askId} className="text-lg">
        {label("nextAsk")}
      </h3>
      <Path next={next} labelledBy={askId} />
      <p className="text-sm text-muted-foreground">
        {label("madeOn", { date: date.format(new Date(map.made)) })} <MapLink />
      </p>
    </Panel>
  );
}

/** The helper serves only the lesson itself, so the map page can be opened only from disk. */
export function MapLink() {
  const label = useLabel();
  if (location.protocol !== "file:") return null;
  return (
    <a href="map.html" className="font-bold text-info-ink underline underline-offset-4">
      {label("mapLink")}
    </a>
  );
}

const LEVELS = [
  ["too easy", "tooEasyRating"],
  ["right", "rightRating"],
  ["too hard", "tooHardRating"],
] as const;

function Rating() {
  const { progress, state } = useProgress();
  const label = useLabel();
  const levelId = useId();
  const starsId = useId();
  const { rating } = state;
  const rate = (change: typeof rating) => progress.update({ rating: { ...rating, ...change } });
  return (
    <Panel>
      <Tag>{label("ratingTag")}</Tag>
      <div className="flex flex-wrap items-center gap-3">
        <b id={levelId} className="min-w-14">
          {label("level")}
        </b>
        <RadioGroup
          aria-labelledby={levelId}
          value={rating.level ?? ""}
          onValueChange={(level) => rate({ level: level as (typeof LEVELS)[number][0] })}
          className="flex flex-wrap gap-2"
        >
          {LEVELS.map(([level, name]) => (
            <Radio.Root
              key={level}
              value={level}
              nativeButton
              render={<button />}
              className="press min-h-11 rounded-2xl border-border bg-card px-4 font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40 data-checked:border-info data-checked:bg-info-soft data-checked:text-info-ink"
            >
              {label(name)}
            </Radio.Root>
          ))}
        </RadioGroup>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <b id={starsId} className="min-w-14">
          {label("interest")}
        </b>
        <RadioGroup
          aria-labelledby={starsId}
          value={rating.stars ?? 0}
          onValueChange={(stars) => rate({ stars: stars as number })}
          className="flex"
        >
          {[1, 2, 3, 4, 5].map((stars) => (
            <Radio.Root
              key={stars}
              value={stars}
              nativeButton
              render={<button />}
              aria-label={label("stars", { n: stars })}
              className={cn(
                "rounded-lg p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                stars <= (rating.stars ?? 0) ? "text-star" : "text-input",
              )}
            >
              <IconStarFilled className="size-8" />
            </Radio.Root>
          ))}
        </RadioGroup>
      </div>
      <input
        aria-label={label("comment")}
        placeholder={label("comment")}
        value={rating.comment ?? ""}
        onChange={(event) => rate({ comment: event.target.value })}
        className={FIELD}
      />
    </Panel>
  );
}

const ENDINGS: Record<NonNullable<FeedbackState["last"]>, Label> = {
  submitted: "submitted",
  "already submitted": "alreadySubmitted",
  failed: "submitFailed",
  "no answer": "noAnswer",
  unreachable: "unreachable",
};

function HandIn({ ids }: { ids: string[] }) {
  const data = useData();
  const { progress } = useProgress();
  const label = useLabel();
  const [feedback, setFeedback] = useState<FeedbackState>();
  const [page] = useState(() => pageFeedback(setFeedback));
  const [copied, setCopied] = useState<{ text?: string }>();
  const { submit, last } = feedback ?? page.state();
  const result = () => resultOf(data, ids, progress);
  const copy = async () => setCopied({ text: await page.copy(result()) });
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3">
        {submit !== "gone" && (
          <Button disabled={submit !== "ready"} onClick={() => page.submit(result())}>
            <IconSend />
            {label("submit")}
          </Button>
        )}
        <Button variant={submit === "gone" ? "default" : "outline"} onClick={copy}>
          <IconCopy />
          {label("copy")}
        </Button>
      </div>
      <div role="status" className="grid gap-2 font-bold text-info-ink">
        {last && <p>{label(ENDINGS[last])}</p>}
        {copied && <p>{label(copied.text === undefined ? "copied" : "copyRefused")}</p>}
      </div>
      {copied?.text !== undefined && (
        <textarea
          readOnly
          aria-label={label("result")}
          value={copied.text}
          rows={8}
          onFocus={(event) => event.target.select()}
          className={cn(FIELD, "font-mono text-sm")}
        />
      )}
    </div>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  const label = useLabel();
  return (
    <section className="grid gap-2 border-t-2 pt-6 text-sm text-muted-foreground">
      <h3 className="font-extrabold">{label("sources")}</h3>
      <ul className="grid gap-1.5">
        {sources.map(({ fact, title, url }) => (
          <li key={fact + url}>
            {fact}{" "}
            <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

type EndProps = {
  ids: string[];
  open: string;
  points: string[];
  sandbox: ReactNode;
  next: NextQuestion[];
  sources: Source[];
};

export function End({ ids, open, points, sandbox, next, sources }: EndProps) {
  const label = useLabel();
  return (
    <>
      <OpenQuestion open={open} points={points} />
      <Panel>
        <Tag>{label("sandboxTag")}</Tag>
        {sandbox}
      </Panel>
      <NextStop next={next} />
      <Rating />
      <HandIn ids={ids} />
      <Sources sources={sources} />
    </>
  );
}
