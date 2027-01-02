import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  chromium,
  type Page,
} from "playwright";
import { expect } from "vitest";
import type { LessonFile } from "../src/lesson/data.ts";

const run = promisify(execFile);
const root = join(import.meta.dirname, "..");
export const FIXTURE = JSON.parse(
  readFileSync(join(root, "test/fixture/lesson.json"), "utf8"),
) as LessonFile;

/** Keeps the pages of one test file, builds each once and removes them at the end. */
export async function workshop() {
  const out = mkdtempSync(join(tmpdir(), "teach-template-"));
  mkdirSync(join(root, ".build"), { recursive: true });
  const sources = mkdtempSync(join(root, ".build", "examples-"));
  const browser: Browser = await chromium.launch();
  const built = new Map<string, Promise<string>>();
  const waiting: Promise<unknown>[] = [];

  /** Builds a folder that holds a lesson. Four builds run at the same time at most. */
  const build = (folder: string, name: string) => {
    const started = async () => {
      // A folder of its own, because files can be beside the page.
      const file = join(out, name, `${name}.html`);
      const options = ["--lesson", folder, "--client", "test/client.ts", "--out", file];
      await run(process.execPath, ["build.ts", ...options], { cwd: root });
      return file;
    };
    const lane = built.size % 4;
    const page = (waiting[lane] ?? Promise.resolve()).then(started);
    waiting[lane] = page.catch(() => undefined);
    return page;
  };

  return {
    lesson(folder: string) {
      const name = folder.replaceAll("/", "-");
      if (!built.has(name)) built.set(name, build(folder, name));
      return built.get(name)!;
    },
    /** One file of examples/libraries as a page of its own. */
    library(name: string) {
      return this.written(
        name,
        `export { default } from "../../../examples/libraries/${name}.tsx";\n`,
      );
    },
    /**
     * A lesson from its source, in a folder that git ignores. `change` replaces fields of
     * lesson.json, and `files` holds other files of the lesson by their path in that folder.
     */
    written(
      name: string,
      source: string,
      change: Partial<LessonFile> = {},
      files: Record<string, string | Buffer> = {},
    ) {
      if (!built.has(name)) {
        const folder = join(sources, name);
        mkdirSync(folder);
        writeFileSync(join(folder, "lesson.json"), JSON.stringify({ ...FIXTURE, ...change }));
        for (const [path, content] of Object.entries({ ...files, "lesson.tsx": source })) {
          mkdirSync(dirname(join(folder, path)), { recursive: true });
          writeFileSync(join(folder, path), content);
        }
        built.set(name, build(folder, name));
      }
      return built.get(name)!;
    },
    /**
     * Opens pages for one test. `close` fails when one of them reported an error or asked another
     * site for something, unless the error or the address is `expected`.
     */
    visitor(expected?: RegExp) {
      const contexts: BrowserContext[] = [];
      const faults: string[] = [];
      return {
        async open(file: string, options: BrowserContextOptions = {}) {
          const context = await browser.newContext({ offline: true, ...options });
          contexts.push(context);
          context.setDefaultTimeout(4000);
          const page = await context.newPage();
          page.on("pageerror", ({ message }) => {
            if (!expected?.test(message)) faults.push(message);
          });
          page.on("console", (message) => {
            if (message.type() === "error" && !expected?.test(message.text()))
              faults.push(message.text());
          });
          page.on("request", (request) => {
            const url = request.url();
            if (/^https?:\/\/(?!127\.0\.0\.1\/)/.test(url) && !expected?.test(url))
              faults.push(url);
          });
          await page.goto(pathToFileURL(file).href);
          return page;
        },
        async close() {
          await Promise.all(contexts.map((context) => context.close()));
          expect(faults).toEqual([]);
        },
      };
    },
    async close() {
      await browser.close();
      for (const folder of [out, sources]) rmSync(folder, { recursive: true, force: true });
    },
  };
}

/** Passes the guess, so that the part of examples/libraries/page.tsx appears. */
export async function reach(page: Page) {
  await page.getByRole("radio", { name: "Yes" }).click();
  await page.getByRole("button", { name: "¤This is my guess" }).click();
  await page.getByRole("button", { name: "I have tried it" }).waitFor();
}

/** Gives the page and its files over HTTP, as the helper of the skill does, and hands over what it submits. */
export async function serve(
  page: Page,
  file: string,
  address: string,
  onSubmit?: (body: unknown) => void,
) {
  await page.route(`${address}assets/**`, (route) => {
    const place = decodeURIComponent(route.request().url().slice(address.length));
    return route.fulfill({ path: join(dirname(file), place) });
  });
  await page.route(address, async (route) => {
    if (route.request().method() === "POST") onSubmit?.(route.request().postDataJSON());
    await route.fulfill({ contentType: "text/html", body: readFileSync(file, "utf8") });
  });
  await page.goto(address);
}
