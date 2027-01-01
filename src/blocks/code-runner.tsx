import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { EditorView } from "@codemirror/view";
import { IconPlayerPlayFilled } from "@tabler/icons-react";
import CodeMirror from "@uiw/react-codemirror";
import { useLabel } from "@/lesson/context.tsx";
import type { Outcome } from "@/run/protocol.ts";
import { type Language, Runner, SECONDS } from "@/run/runner.ts";
import { Button } from "@/ui/button.tsx";
import { useDark } from "@/ui/use-dark.ts";

const look = EditorView.theme({
  "&": { backgroundColor: "transparent", fontSize: "15px" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.7" },
  ".cm-content": { padding: "12px 0" },
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: "var(--muted-foreground)",
  },
});

type CodeRunnerProps = {
  /** Names the editor for a screen reader. */
  label: string;
  /** From `@/run/javascript.ts`, `@/run/sql.ts` or `@/run/python.ts`. */
  language: Language;
  /** The code that stands in the editor at first. */
  code: string;
  /** Runs before the code and is not shown, for example to fill a table. */
  setup?: string;
  /** Called after each run, for example to finish the try. */
  onRun?: (outcome: Outcome, code: string) => void;
};

/** Code that the person changes and runs. It cannot reach the lesson and ends after ten seconds. */
export function CodeRunner({ label, language, code, setup, onRun }: CodeRunnerProps) {
  const text = useLabel();
  const dark = useDark();
  const runner = useRef<Runner>(null);
  const [typed, setTyped] = useState(code);
  const [phase, setPhase] = useState<"idle" | "loading" | "running">("idle");
  const [outcome, setOutcome] = useState<Outcome>();

  useEffect(() => () => runner.current?.end(), []);

  const run = async () => {
    if (phase !== "idle") return;
    runner.current ??= new Runner(language, setup);
    setPhase("loading");
    setOutcome(undefined);
    const next = await runner.current.run(typed, () => setPhase("running"));
    setOutcome(next);
    setPhase("idle");
    onRun?.(next, typed);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    void run();
  };

  return (
    <div className="grid gap-3">
      <div
        onKeyDownCapture={onKeyDown}
        className="overflow-hidden rounded-2xl border-2 border-border bg-secondary focus-within:border-ring"
      >
        <CodeMirror
          aria-label={label}
          value={typed}
          onChange={setTyped}
          theme={dark ? "dark" : "light"}
          extensions={[
            look,
            language.editor,
            EditorView.lineWrapping,
            EditorView.contentAttributes.of({ "aria-label": label }),
          ]}
          indentWithTab={false}
          basicSetup={{
            foldGutter: false,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
          }}
        />
      </div>
      <Button disabled={phase !== "idle"} onClick={run}>
        <IconPlayerPlayFilled aria-hidden />
        {text("runCode")}
      </Button>
      <div role="status">
        {phase === "running" && <p className="text-muted-foreground">{text("running")}</p>}
        {outcome && <Shown outcome={outcome} />}
      </div>
    </div>
  );
}

function Shown({ outcome }: { outcome: Outcome }) {
  const text = useLabel();
  if ("stopped" in outcome) {
    return (
      <p className="rounded-2xl bg-warning-soft p-4 text-warning-ink">
        {text("codeStopped", { n: SECONDS })}
      </p>
    );
  }
  if ("error" in outcome) {
    return (
      <pre className="overflow-x-auto rounded-2xl bg-warning-soft p-4 text-sm whitespace-pre-wrap text-warning-ink">
        {outcome.error}
      </pre>
    );
  }
  const { lines = [], tables = [] } = outcome;
  if (!lines.length && !tables.length) {
    return <p className="text-muted-foreground">{text("noOutput")}</p>;
  }
  return (
    <div className="grid gap-3">
      {lines.length > 0 && (
        <pre className="max-h-80 overflow-auto rounded-2xl bg-secondary p-4 text-sm">
          {lines.join("\n")}
        </pre>
      )}
      {tables.map(({ columns, rows }, place) => (
        <div key={place} className="max-h-80 overflow-auto rounded-2xl border-2 border-border">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-secondary">
              <tr>
                {columns.map((column, index) => (
                  <th key={index} className="px-3 py-2">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, line) => (
                <tr key={line} className="border-t border-border">
                  {row.map((value, index) => (
                    <td key={index} className="px-3 py-1.5">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
