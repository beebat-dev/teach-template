import type { QuestionEnd, Result } from "./data.ts";

export type GuessState = { text: string; right: boolean } | "skipped" | "shown";

/** How far one segment is. A missing field is a step that the person has not finished. */
export type SegmentState = {
  guess?: GuessState;
  tried?: true;
  attempt?: "done" | "skipped" | "shown";
  explained?: true;
  /** The wrong answers to the question itself, in order. */
  wrong?: string[];
  /** Set when the smaller question got its right answer. */
  smaller?: true;
  end?: QuestionEnd;
  /** Set when the person opened the step that goes deeper. */
  deeper?: true;
  /** Set when the person left the segment as too easy. */
  tooEasy?: true;
};

export type ProgressState = {
  /** The position of the open segment. After the last one comes the end. */
  at: number;
  segments: Record<string, SegmentState>;
  open?: string;
  /** Set when the person compared their answer to the open question with the points. */
  compared?: true;
  next?: string;
  rating: Result["rating"];
  /** What the interactive parts of this lesson keep, by name. */
  kept: Record<string, unknown>;
};

/** The seconds that the person spent in a segment, in its deeper step or at the end. */
type Spent = { segments: Record<string, number>; deeper: Record<string, number>; end: number };

type Saved = { state: ProgressState; spent: Spent; inDeeper: boolean };

const START: ProgressState = { at: 0, segments: {}, rating: {}, kept: {} };
const AGAIN = "#again";

/**
 * How far the person is, kept in the browser under the id of the lesson. The page starts again when
 * its address ends in `#again`.
 */
export class Progress {
  #key: string;
  #ids: string[] = [];
  #state = START;
  #spent: Spent = { segments: {}, deeper: {}, end: 0 };
  #inDeeper = false;
  #listeners = new Set<() => void>();

  constructor(key: string) {
    this.#key = `teach:${key}`;
    if (location.hash === AGAIN) {
      history.replaceState(null, "", location.pathname + location.search);
    } else {
      this.#load();
    }
    setInterval(() => this.#tick(), 1000);
    addEventListener("pagehide", () => this.#save());
  }

  get = () => this.#state;

  get spent(): Readonly<Spent> {
    return this.#spent;
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Names the segments of the lesson in their order. */
  setSegments(ids: string[]) {
    this.#ids = ids;
  }

  update(change: Partial<ProgressState>) {
    this.#state = { ...this.#state, ...change };
    this.#save();
    for (const listener of this.#listeners) listener();
  }

  updateSegment(id: string, change: SegmentState) {
    const { segments } = this.#state;
    this.update({ segments: { ...segments, [id]: { ...segments[id], ...change } } });
  }

  go(at: number) {
    this.#inDeeper = false;
    this.update({ at });
  }

  openDeeper(id: string) {
    this.#inDeeper = true;
    this.updateSegment(id, { deeper: true });
  }

  #tick() {
    if (document.hidden) return;
    const id = this.#ids[this.#state.at];
    if (id === undefined) {
      this.#spent.end += 1;
    } else {
      const part = this.#inDeeper ? this.#spent.deeper : this.#spent.segments;
      part[id] = (part[id] ?? 0) + 1;
    }
  }

  #load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.#key) ?? "{}") as Partial<Saved>;
      if (!saved.state || !saved.spent) return;
      this.#state = { ...START, ...saved.state };
      this.#spent = saved.spent;
      this.#inDeeper = saved.inDeeper === true;
    } catch {}
  }

  #save() {
    const saved: Saved = {
      state: this.#state,
      spent: this.#spent,
      inDeeper: this.#inDeeper,
    };
    try {
      localStorage.setItem(this.#key, JSON.stringify(saved));
    } catch {}
  }
}
