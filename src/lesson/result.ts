import type { LessonFile, Result } from "./data.ts";
import type { Progress } from "./progress.ts";

const minutes = (seconds = 0) => Math.round(seconds / 6) / 10;

/** What the page copies and submits, for the segments in this order. */
export function resultOf(data: LessonFile, ids: string[], progress: Progress): Result {
  const state = progress.get();
  const { spent } = progress;
  const segments = ids.map((id) => ({ id, ...state.segments[id] }));
  const open = state.open?.trim();
  const comment = state.rating.comment?.trim();
  return {
    subject: data.subject,
    lesson: data.lesson,
    questions: segments.map(({ id, wrong = [], end = "skipped" }) => ({
      id,
      tries: wrong.length + (end.startsWith("right") ? 1 : 0),
      wrong,
      end,
    })),
    tooEasy: segments.filter(({ tooEasy, end }) => tooEasy && !end).map(({ id }) => id),
    guesses: Object.fromEntries(
      segments.flatMap(({ id, guess }) => (typeof guess === "object" ? [[id, guess.text]] : [])),
    ),
    ...(open && { open }),
    ...(state.next && { next: state.next }),
    minutes: {
      segments: Object.fromEntries(ids.map((id) => [id, minutes(spent.segments[id])])),
      deeper: Object.fromEntries(
        segments.flatMap(({ id, deeper }) => (deeper ? [[id, minutes(spent.deeper[id])]] : [])),
      ),
      end: minutes(spent.end),
    },
    rating: {
      ...(state.rating.level && { level: state.rating.level }),
      ...(state.rating.stars && { stars: state.rating.stars }),
      ...(comment && { comment }),
    },
  };
}
