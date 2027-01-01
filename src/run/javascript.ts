import { javascript as editor } from "@codemirror/lang-javascript";
import worker from "worker-source:javascript";
import type { Language } from "./runner.ts";

export const javascript: Language = {
  name: "JavaScript",
  worker,
  editor: editor(),
  keeps: false,
};
