import { MOST_LINES } from "./protocol.ts";
import { serve } from "./worker.ts";

const AsyncFunction = (async () => {}).constructor as new (
  ...parts: string[]
) => (console: { log: (...values: unknown[]) => void }) => Promise<void>;

function textOf(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value !== "object" || value === null || value instanceof Error) return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
}

serve(() => {
  // Each run is a function of its own, so the setup goes in front of the code that follows it.
  let before = "";
  return async (code) => {
    const lines: string[] = [];
    const log = (...values: unknown[]) => {
      if (lines.length < MOST_LINES) lines.push(values.map(textOf).join(" "));
    };
    await new AsyncFunction("console", `${before}\n${code}`)({ log });
    before ||= code;
    return { lines };
  };
});
