import { Component, type ReactNode } from "react";
import { useLabel } from "@/lesson/context.tsx";

const Note = () => (
  <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
    {useLabel()("needsTeach")}
  </p>
);

/** Keeps the rest of the lesson when a part fails, and shows a note in place of that part. */
export class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? <Note /> : this.props.children;
  }
}

/**
 * Holds a part whose code reads imported files, such as a texture or a sound that it decodes.
 * From disk Chrome lets code read none of the files beside the page, so a note takes its place.
 */
export function ReadsFiles({ files, children }: { files: string[]; children: ReactNode }) {
  const beside = files.some((file) => file.startsWith("assets/"));
  return location.protocol === "file:" && beside ? <Note /> : <Fallback>{children}</Fallback>;
}
