import { type ReactElement, useState } from "react";
import { MotionConfig } from "motion/react";
import { PageContext } from "./context.tsx";
import type { LessonFile } from "./data.ts";
import { Progress } from "./progress.ts";

export function LessonPage({ data, children }: { data: LessonFile; children: ReactElement }) {
  const [page] = useState(() => ({
    data,
    progress: new Progress(`${data.subject}/${data.lesson}`),
  }));
  return (
    <PageContext value={page}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </PageContext>
  );
}
