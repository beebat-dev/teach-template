import { python as editor } from "@codemirror/lang-python";
import worker from "worker-source:python";
import type { Language } from "./runner.ts";

/** MicroPython, which has the language and a small part of the standard library. */
export const python: Language = { name: "Python", worker, editor: editor(), keeps: false };
