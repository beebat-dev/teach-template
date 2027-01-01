import { sql as editor } from "@codemirror/lang-sql";
import worker from "worker-source:sql";
import type { Language } from "./runner.ts";

/** SQLite. Its tables stay from one run to the next. */
export const sql: Language = { name: "SQL", worker, editor: editor(), keeps: true };
