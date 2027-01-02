import { createContext, useContext, useState, useSyncExternalStore } from "react";
import type { LessonFile } from "./data.ts";
import type { Label } from "./labels.ts";
import type { Progress, SegmentState } from "./progress.ts";

export const PageContext = createContext<{ data: LessonFile; progress: Progress } | null>(null);

function usePage() {
  const page = useContext(PageContext);
  if (!page) throw new Error("Use the parts of a lesson only inside lesson.tsx.");
  return page;
}

export const useData = () => usePage().data;

export function useProgress() {
  const { progress } = usePage();
  return { progress, state: useSyncExternalStore(progress.subscribe, progress.get) };
}

/** Gives the page's own words, with `{name}` replaced by the value of that name. */
export function useLabel() {
  const { labels } = useData();
  return (label: Label, values: Record<string, string | number> = {}) =>
    labels[label]!.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
}

/** The id of the segment around a part. */
export const SegmentContext = createContext("end");

/** What the person is asked to do with the part, when it is what they try. */
export const TaskContext = createContext<string | undefined>(undefined);

export function useSegment() {
  const id = useContext(SegmentContext);
  const { progress, state } = useProgress();
  return {
    id,
    state: state.segments[id] ?? {},
    update: (change: SegmentState) => progress.updateSegment(id, change),
  };
}

/**
 * Like useState, but the value is still there after the page was closed. It must fit into JSON.
 * The name belongs to the segment around the part.
 */
export function useKept<Value>(name: string, start: Value) {
  const { progress, state } = useProgress();
  const key = `${useContext(SegmentContext)}/${name}`;
  const [first] = useState(start);
  const value = (key in state.kept ? state.kept[key] : first) as Value;
  const keep = (next: Value) => progress.update({ kept: { ...progress.get().kept, [key]: next } });
  return [value, keep] as const;
}
