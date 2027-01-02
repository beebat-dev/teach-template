export type State = "not started" | "started" | "finished";

export type MapLesson = {
  id: string;
  stage?: string;
  question: string;
  concept: string;
  after: string[];
  fields: string[];
};

export type Stage = { id: string; name: string; goal: string };

/** lesson.json, which stands beside lesson.tsx. */
export type LessonFile = {
  /** The id of the subject. `name` is what the page shows. */
  subject: string;
  name: string;
  stage?: string;
  lesson: string;
  language: string;
  /**
   * Writes every video and sound, and each picture of more than 1 MB, to `assets/<lesson>/` beside
   * the page. Without it they are in the page. teach sets it.
   */
  assets?: boolean;
  /** The build adds the template's own text, in Chinese or English, for a label that is missing. */
  labels: Record<string, string>;
  map: { made: string; stages?: Stage[]; lessons: (MapLesson & { state: State })[] };
};

export type QuestionEnd = "right" | "right after help" | "shown" | "skipped";

/** What the page copies and submits. */
export type Result = {
  subject: string;
  lesson: string;
  questions: { id: string; tries: number; wrong: string[]; end: QuestionEnd }[];
  tooEasy: string[];
  guesses: Record<string, string>;
  open?: string;
  /** The id of a lesson on the map, or the question itself when it leads to a stage or a new lesson. */
  next?: string;
  minutes: { segments: Record<string, number>; deeper: Record<string, number>; end: number };
  rating: { level?: "too easy" | "right" | "too hard"; stars?: number; comment?: string };
};
