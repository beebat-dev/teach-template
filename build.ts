#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { build } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { pagePlugins } from "./build/plugins.ts";
import type { LessonFile } from "./src/lesson/data.ts";
import { LABELS } from "./src/lesson/labels.ts";

const HELP = `Usage:
  node build.ts --lesson <folder> --client <file> --out <file>

Builds the lesson in <folder> into one HTML file that works offline.

Options:
  --lesson  A folder inside this repository that holds lesson.tsx and lesson.json.
  --client  The module that copies and submits the result (see src/env.d.ts).
  --out     The HTML file to write.`;

const root = import.meta.dirname;

class Failure extends Error {}

type Options = { lesson: string; client: string; out: string };

function fail(message: string): never {
  throw new Failure(message);
}

function options(): Options {
  try {
    const { values } = parseArgs({
      options: {
        lesson: { type: "string" },
        client: { type: "string" },
        out: { type: "string" },
        help: { type: "boolean" },
      },
    });
    if (values.help) {
      console.log(HELP);
      process.exit(0);
    }
    const { lesson, client, out } = values;
    if (lesson && client && out) return { lesson, client, out };
  } catch {}
  console.error(HELP);
  return process.exit(2);
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function main(values: Options) {
  const folder = resolve(values.lesson);
  if (relative(root, folder).startsWith(".."))
    fail("the lesson folder must be inside the template");

  const data = JSON.parse(readFileSync(join(folder, "lesson.json"), "utf8")) as Omit<
    LessonFile,
    "labels"
  > &
    Partial<LessonFile>;
  const missing = LABELS.filter((label) => !data.labels?.[label]);
  if (missing.length) fail(`lesson.json has no label for: ${missing.join(", ")}`);
  const lesson = data.map.lessons.find((entry) => entry.id === data.lesson);
  if (!lesson) fail(`the map in lesson.json has no lesson "${data.lesson}"`);

  mkdirSync(join(root, ".build"), { recursive: true });
  const work = mkdtempSync(join(root, ".build", "page-"));
  try {
    writeFileSync(
      join(work, "tsconfig.json"),
      JSON.stringify({ extends: "../../tsconfig.json", include: ["../../src", folder] }),
    );
    try {
      execFileSync(
        process.execPath,
        [
          join(root, "node_modules/@typescript/native-preview/bin/tsgo"),
          "-p",
          join(work, "tsconfig.json"),
        ],
        { cwd: root, encoding: "utf8" },
      );
    } catch (error) {
      const found = error instanceof Error && "stdout" in error ? error.stdout : error;
      fail(`the lesson does not fit the template's types\n${String(found)}`);
    }
    await build({
      configFile: false,
      root,
      logLevel: "warn",
      plugins: [
        {
          name: "lesson-page",
          transformIndexHtml: {
            order: "pre",
            handler: (html) =>
              html
                .replace("%LANGUAGE%", escape(data.language))
                .replace("%TITLE%", () => escape(lesson.question)),
          },
        },
        {
          // Tailwind passes over folders that git ignores, and a lesson can be in one.
          name: "lesson-styles",
          enforce: "pre",
          transform: (code, id) =>
            id === join(root, "src/theme.css")
              ? `${code}\n@source ${JSON.stringify(folder)};`
              : undefined,
        },
        ...pagePlugins(),
        react(),
        tailwindcss(),
        viteSingleFile(),
      ],
      resolve: {
        alias: {
          "@": join(root, "src"),
          "lesson-source": join(folder, "lesson.tsx"),
          "lesson-data": join(folder, "lesson.json"),
          "page-feedback": resolve(values.client),
        },
      },
      build: { outDir: join(work, "out"), chunkSizeWarningLimit: 20_000 },
    }).catch((error: unknown) => fail(`the page could not be built\n${messageOf(error)}`));
    const out = resolve(values.out);
    mkdirSync(dirname(out), { recursive: true });
    copyFileSync(join(work, "out", "index.html"), out);
    console.log(out);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

try {
  await main(options());
} catch (error) {
  if (!(error instanceof Failure)) throw error;
  console.error(`error: ${error.message}`);
  process.exitCode = 1;
}
