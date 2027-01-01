declare module "lesson-source" {
  const lesson: import("react").ReactElement;
  export default lesson;
}

declare module "lesson-data" {
  const data: import("./lesson/data.ts").LessonFile;
  export default data;
}

/** `--client` of build.mjs names the module behind this interface. */
declare module "page-feedback" {
  export type FeedbackState = {
    /** With `gone` a page shows no Submit. With `busy` and `done` nobody can choose it. */
    submit: "ready" | "busy" | "done" | "gone";
    last?: "submitted" | "already submitted" | "failed" | "no answer" | "unreachable";
  };
  export function pageFeedback(onChange: (state: FeedbackState) => void): {
    state(): FeedbackState;
    submit(result: unknown): Promise<void>;
    /** Returns the text when the browser refused to copy it. */
    copy(result: unknown): Promise<string | undefined>;
  };
}

declare module "sql.js/dist/sql-wasm-inline.js" {
  export { default } from "sql.js";
}
