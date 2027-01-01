import type { FeedbackState } from "page-feedback";

/** Stands in for the page part of the shared helper: a page served over HTTP can submit. */
export function pageFeedback(onChange: (state: FeedbackState) => void) {
  let state: FeedbackState = { submit: location.protocol === "http:" ? "ready" : "gone" };
  const change = (next: FeedbackState) => {
    state = next;
    onChange(state);
  };
  return {
    state: () => state,
    async submit(result: unknown) {
      change({ submit: "busy" });
      const answer = await fetch(location.pathname, {
        method: "POST",
        body: JSON.stringify(result),
      });
      change(
        answer.ok ? { submit: "done", last: "submitted" } : { submit: "ready", last: "failed" },
      );
    },
    async copy(result: unknown) {
      const text = JSON.stringify(result, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        return undefined;
      } catch {
        return text;
      }
    },
  };
}
