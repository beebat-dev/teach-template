import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  chromium,
  type Page,
} from "playwright";
import { afterAll, beforeAll, expect, test as base } from "vitest";
import type { Result } from "../src/lesson/data.ts";

const root = join(import.meta.dirname, "..");
const dir = mkdtempSync(join(tmpdir(), "teach-template-"));
const file = join(dir, "halves.html");
const SERVED = "http://127.0.0.1/lesson/";
let browser: Browser;

beforeAll(async () => {
  execFileSync(
    process.execPath,
    ["build.mjs", "--lesson", "test/fixture", "--client", "test/client.ts", "--out", file],
    { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
  );
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  rmSync(dir, { recursive: true, force: true });
});

type Open = (options?: BrowserContextOptions) => Promise<Page>;
type Serve = () => Promise<{ page: Page; submitted: () => Result | undefined }>;

/**
 * `openLesson` opens the lesson from disk, and `serveLesson` from an address that takes its result.
 * The test fails when a page reports an error.
 */
const test = base.extend<{ openLesson: Open; serveLesson: Serve }>({
  serveLesson: async ({ openLesson }, provide) => {
    await provide(async () => {
      const page = await openLesson();
      let result: Result | undefined;
      await page.route(SERVED, async (route) => {
        if (route.request().method() === "POST") result = route.request().postDataJSON();
        await route.fulfill({ contentType: "text/html", body: readFileSync(file, "utf8") });
      });
      await page.goto(SERVED);
      return { page, submitted: () => result };
    });
  },
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  openLesson: async ({}, provide) => {
    const contexts: BrowserContext[] = [];
    const errors: string[] = [];
    await provide(async (options = {}) => {
      const context = await browser.newContext({ offline: true, ...options });
      contexts.push(context);
      context.setDefaultTimeout(4000);
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto(pathToFileURL(file).href);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(errors).toEqual([]);
  },
});

const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).last().click();
const choose = (page: Page, name: string) => page.getByRole("radio", { name }).last().click();
const sees = (page: Page, text: string | RegExp) =>
  page.getByText(text).last().waitFor({ state: "visible" });
const count = (page: Page, text: string | RegExp) => page.getByText(text).count();

test("explains only after the try and then judges the guess (B18)", async ({ openLesson }) => {
  const page = await openLesson();
  await choose(page, "·Three");
  await press(page, "¤This is my guess");
  await sees(page, "¤Noted: ·Three");
  expect(await page.getByRole("button", { name: "¤Show me why" }).isDisabled()).toBe(true);
  expect(await count(page, /·Explanation one|¤You guessed/)).toBe(0);

  await press(page, "·Press me");
  await press(page, "¤Show me why");
  await sees(page, "·Explanation one");
  await sees(page, "¤You guessed ·Three, but it is ·Two");
});

/** Goes through the first segment up to its question. */
async function reachQuestion(page: Page) {
  await choose(page, "·Two");
  await press(page, "¤This is my guess");
  await press(page, "·Press me");
  await press(page, "¤Show me why");
  await press(page, "¤Test yourself");
}

async function answer(page: Page, option: string) {
  await page.getByRole("radio", { name: option }).first().click();
  await page.getByRole("button", { name: "¤Check" }).first().click();
}

test("helps in three steps and counts only answers to the question (B22, B23)", async ({
  openLesson,
}) => {
  const page = await openLesson();
  await reachQuestion(page);
  const showAnswer = page.getByRole("button", { name: "¤Show the answer" });

  await answer(page, "·No");
  await sees(page, "·A smaller question");
  expect(await showAnswer.isVisible()).toBe(true);
  await choose(page, "·Left");
  await sees(page, "¤Not that one");
  expect(await count(page, "·It is not no")).toBe(0);
  await choose(page, "·Right");
  await sees(page, "·So look to the right");

  await answer(page, "·Maybe");
  await sees(page, "·It is not no");
  expect(await showAnswer.isVisible()).toBe(true);
  expect(await count(page, "·Cross out the others")).toBe(0);

  await answer(page, "·Never");
  await sees(page, "·Cross out the others");
  await sees(page, "¤The answer: ·Yes");
  expect(await page.getByRole("button", { name: "¤Check" }).count()).toBe(0);
});

test("says at once that an answer is right (B22)", async ({ openLesson }) => {
  const page = await openLesson();
  await reachQuestion(page);
  await answer(page, "·Yes");
  await sees(page, "¤That is right");
  await sees(page, "·Because yes");
});

test("skips a step and still shows the explanation (B19, B20)", async ({ openLesson }) => {
  const page = await openLesson();
  await press(page, "¤Skip");
  await press(page, "¤Skip");
  await sees(page, "·Explanation one");
  expect(await count(page, "¤You guessed")).toBe(0);
  await press(page, "¤Test yourself");
  await press(page, "¤Skip");
  expect(await count(page, "·Cross out the others")).toBe(0);
  await press(page, "¤Next");
  await sees(page, "·Segment two");
});

test("shows the answer of a guess and of a try on request (B19)", async ({ openLesson }) => {
  const page = await openLesson();
  await press(page, "¤Show the answer");
  await sees(page, "¤The answer: ·Two");
  await press(page, "¤Show the answer");
  await sees(page, "·It lights up");
  await sees(page, "·Explanation one");
});

test("skips a whole segment without its explanation and goes back to it (B19, B20)", async ({
  openLesson,
}) => {
  const page = await openLesson();
  await choose(page, "·Three");
  await press(page, "¤This is my guess");
  await press(page, "¤Too easy, skip");
  await sees(page, "·Segment two");
  expect(await count(page, "·Explanation one")).toBe(0);
  await press(page, "¤Back");
  await sees(page, "¤Noted: ·Three");
  await press(page, "·Press me");
  await press(page, "¤Show me why");
  await sees(page, "·Explanation one");
});

test("takes a drawn guess as the try (B18)", async ({ openLesson }) => {
  const page = await openLesson();
  await press(page, "¤Too easy, skip");
  await press(page, "·Draw a falling line");
  await sees(page, "·Explanation two");
  await sees(page, "¤You guessed ·a falling line, but it is ·a rising line");
});

async function skipToEnd(page: Page) {
  for (let segment = 1; segment <= 3; segment++) await press(page, "¤Too easy, skip");
  await sees(page, "¤Before you go");
}

test("offers no result before the end, and one after everything was skipped (B26)", async ({
  serveLesson,
}) => {
  const { page, submitted } = await serveLesson();
  const ways = page.getByRole("button", { name: /¤Submit|¤Copy result/ });
  expect(await ways.count()).toBe(0);
  await skipToEnd(page);
  expect(await ways.count()).toBe(2);
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()).toMatchObject({
    subject: "numbers",
    lesson: "halves",
    tooEasy: ["one", "two", "three"],
    guesses: {},
    rating: {},
  });
  expect(submitted()).not.toHaveProperty("open");
  expect(submitted()).not.toHaveProperty("next");
});

test("ends with the parts in order and one result (B16, B25, B46)", async ({ serveLesson }) => {
  const { page, submitted } = await serveLesson();
  await reachQuestion(page);
  await answer(page, "·No");
  await answer(page, "·Yes");
  await press(page, "¤Next");

  await press(page, "·Draw a falling line");
  await press(page, "¤Test yourself");
  await answer(page, "·Yes");
  await press(page, "¤Next");

  await press(page, "¤This is my guess");
  await press(page, "¤Skip");
  await press(page, "¤Test yourself");
  await answer(page, "·Maybe");
  await press(page, "¤Show the answer");
  await press(page, "¤Next");

  const parts = ["¤In your own words", "¤Play", "¤Next stop", "¤How was it?"];
  await sees(page, parts[0]!);
  const text = await page.getByRole("main").innerText();
  const places = parts.map((part) => text.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual(places.toSorted((a, b) => a - b));

  await page.getByRole("textbox", { name: "·Say it in your own words" }).fill("Two equal parts");
  expect(await count(page, "·First point")).toBe(0);
  await press(page, "¤Compare");
  await sees(page, "·First point");
  await choose(page, "·And half of a half?");
  await choose(page, "¤Too hard");
  await choose(page, "¤4 of 5 stars");
  await page.getByRole("textbox", { name: "¤Anything else?" }).fill("More pictures");
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()).toMatchObject({
    subject: "numbers",
    lesson: "halves",
    questions: [
      { id: "one", tries: 2, wrong: ["·No"], end: "right after help" },
      { id: "two", tries: 1, wrong: [], end: "right" },
      { id: "three", tries: 1, wrong: ["·Maybe"], end: "shown" },
    ],
    tooEasy: [],
    guesses: { one: "·Two", two: "·a falling line", three: "·5" },
    open: "Two equal parts",
    next: "quarters",
    rating: { level: "too hard", stars: 4, comment: "More pictures" },
  });
});

test("copies the result that it would submit, and offers no Submit from disk (B26, B38)", async ({
  openLesson,
}) => {
  const page = await openLesson({ permissions: ["clipboard-read", "clipboard-write"] });
  await skipToEnd(page);
  expect(await page.getByRole("button", { name: "¤Submit" }).count()).toBe(0);
  await press(page, "¤Copy result");
  await sees(page, "¤Copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied)).toMatchObject({ lesson: "halves", tooEasy: ["one", "two", "three"] });
});

test("keeps the steps of the lesson folded until the person opens them (B17)", async ({
  openLesson,
}) => {
  const page = await openLesson();
  const total = page.getByText("¤About 15 min in all");
  await total.waitFor();
  await sees(page, "¤4 steps");
  const steps = page.getByRole("listitem").filter({ hasText: /¤About \d+ min/ });
  expect(await steps.count()).toBe(0);

  await total.click();

  await expect
    .poll(() => steps.allInnerTexts())
    .toEqual([
      expect.stringMatching(/·Segment one[^]*4 min/),
      expect.stringMatching(/·Segment two[^]*5 min/),
      expect.stringMatching(/·Segment three[^]*3 min/),
      expect.stringMatching(/¤Before you go[^]*3 min/),
    ]);
});

test("shows the planned minutes, and each source with its fact (B17, B27)", async ({
  openLesson,
}) => {
  const page = await openLesson();
  await sees(page, "¤About 15 min in all");
  for (const [title, minutes] of [
    ["·Segment one", 4],
    ["·Segment two", 5],
    ["·Segment three", 3],
  ] as const) {
    await page
      .getByRole("heading", { name: new RegExp(`${title}.*¤About ${minutes} min`) })
      .waitFor();
    await press(page, "¤Too easy, skip");
  }
  await page.getByRole("heading", { name: /¤Before you go.*¤About 3 min/ }).waitFor();
  const source = page.getByRole("listitem").filter({ hasText: "·A half is 1/2" });
  expect(await source.getByRole("link", { name: "·Book of halves" }).getAttribute("href")).toBe(
    "https://example.com/half",
  );
});

test("shows the path with this lesson, the finished ones and those that can follow (B65)", async ({
  serveLesson,
}) => {
  const { page, submitted } = await serveLesson();
  const top = await page.getByRole("banner").innerText();
  expect(top).toMatch(/·Numbers[^]*·Basics[^]*·What is a half\?/);
  await skipToEnd(page);
  await sees(page, /¤Map of January 1, 2027/);
  const entry = (text: string) => page.getByRole("listitem").filter({ hasText: text });
  await entry("·What is a number?").getByText("¤Finished").waitFor();
  await entry("·What is a half?").getByText("¤This lesson").waitFor();
  await entry("·And half of a half?").getByText("¤Can follow").waitFor();
  await entry("·What is a third?").getByText("¤Can follow").waitFor();
  await entry("·What is an eighth?").getByText("¤After ·quarter").waitFor();
  await entry("·What about zero?").getByText("·Beyond").waitFor();

  await choose(page, "·What is an eighth?");
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()).toMatchObject({ next: "eighths" });
});

test("names a question that leads past the lessons of the map (B25, B46)", async ({
  serveLesson,
}) => {
  const { page, submitted } = await serveLesson();
  await skipToEnd(page);
  await choose(page, "·What about zero?");
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()).toMatchObject({ next: "·What about zero?" });
});

test("opens the whole map over the lesson and closes it again (B65)", async ({ serveLesson }) => {
  const { page } = await serveLesson();
  await press(page, "¤Whole map");
  const map = page.getByRole("dialog", { name: "·Numbers" });
  await map.getByText("¤Map of January 1, 2027").waitFor();
  const entry = (text: string) => map.getByRole("listitem").filter({ hasText: text });
  await entry("·What is a number?").getByText("¤Finished").waitFor();
  await entry("·What is a half?").getByText("¤This lesson").waitFor();
  await entry("·What is an eighth?").getByText("¤After ·quarter").waitFor();

  await map.getByRole("button", { name: "¤Close" }).click();

  await map.waitFor({ state: "detached" });
  await page.getByRole("heading", { name: /·Segment one/ }).waitFor();
});

test("links to the map page from disk and not from the helper (B66)", async ({
  openLesson,
  serveLesson,
}) => {
  const linkOn = async (page: Page) => {
    await press(page, "¤Whole map");
    await page.getByRole("dialog").waitFor();
    return page.getByRole("link", { name: "¤Newest map" });
  };
  expect(await (await linkOn(await openLesson())).getAttribute("href")).toBe("map.html");
  expect(await (await linkOn((await serveLesson()).page)).count()).toBe(0);
});

test("offers the deeper step outside the planned time, and counts only a visible page (B21, B46)", async ({
  serveLesson,
}) => {
  const { page, submitted } = await serveLesson();
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.clock.runFor(60_000);
  await reachQuestion(page);
  await answer(page, "·Yes");
  expect(await count(page, "·Deep text one")).toBe(0);
  await page.clock.runFor(30_000);
  await page.getByRole("button", { name: "·Deeper one" }).click();
  await sees(page, "·Deep text one");
  await page.clock.runFor(120_000);
  await press(page, "¤Next");

  const hide = (value: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
    }, value);
  await hide(true);
  await page.clock.runFor(300_000);
  await hide(false);
  await page.clock.runFor(6_000);
  await press(page, "¤Too easy, skip");
  await press(page, "¤Too easy, skip");
  await page.clock.runFor(60_000);
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()?.minutes).toEqual({
    segments: { one: 1.5, two: 0.1, three: 0 },
    deeper: { one: 2 },
    end: 1,
  });
});

test("goes on where the person left, and starts again when asked (B45, B72)", async ({
  serveLesson,
}) => {
  const { page, submitted } = await serveLesson();
  await reachQuestion(page);
  await answer(page, "·No");
  await page.reload();
  await sees(page, "¤Noted: ·Two");
  await answer(page, "·Maybe");
  await sees(page, "·It is not no");
  await press(page, "¤Show the answer");
  await press(page, "¤Next");
  await page.reload();
  await sees(page, "·Segment two");
  await press(page, "¤Too easy, skip");
  await press(page, "¤Too easy, skip");
  await page.getByRole("textbox", { name: "·Say it in your own words" }).fill("Equal");
  await page.reload();
  await press(page, "¤Submit");
  await sees(page, "¤Submitted");
  expect(submitted()).toMatchObject({
    open: "Equal",
    guesses: { one: "·Two" },
    tooEasy: ["two", "three"],
    questions: [{ wrong: ["·No", "·Maybe"], end: "shown" }, {}, {}],
  });

  await page.goto(`${SERVED}#again`);
  await page.reload();
  await sees(page, "·Segment one");
  expect(await count(page, "¤Noted")).toBe(0);
  expect(page.url()).toBe(SERVED);
});

/** Everything that a person reads or hears, without what the lesson or its labels wrote. */
const ownWords = (page: Page) =>
  page.evaluate(() => {
    const said: string[] = [];
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (!texts.currentNode.parentElement?.closest("script, style, [role=presentation]")) {
        said.push(texts.currentNode.textContent ?? "");
      }
    }
    for (const element of document.querySelectorAll("body *")) {
      for (const name of ["aria-label", "placeholder", "title", "alt", "aria-valuetext"]) {
        said.push(element.getAttribute(name) ?? "");
      }
    }
    return said.filter((text) => /\p{L}/u.test(text) && !/[¤·]/.test(text));
  });

test("says only what the lesson and its labels say", async ({ openLesson }) => {
  const page = await openLesson();
  const own = [];
  await reachQuestion(page);
  for (const option of ["·No", "·Maybe", "·Never"]) {
    await answer(page, option);
    own.push(...(await ownWords(page)));
  }
  await press(page, "·Deeper one");
  await press(page, "¤Next");
  await press(page, "¤Too easy, skip");
  own.push(...(await ownWords(page)));
  await press(page, "¤Too easy, skip");
  await press(page, "¤Compare");
  await press(page, "¤Copy result");
  await sees(page, /¤Copied|¤Select/);
  own.push(...(await ownWords(page)).filter((text) => !text.startsWith("{")));
  expect(own).toEqual([]);
});

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("follows the system between light and dark (B33)", async ({ openLesson }) => {
  const page = await openLesson({ colorScheme: "light" });
  expect(await background(page)).toBe("rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await background(page)).toBe("rgb(19, 31, 36)");
});

test("shows the same lesson without movement when the system asks for it (B30)", async ({
  openLesson,
}) => {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    const page = await openLesson({ reducedMotion });
    await reachQuestion(page);
    const moved = page.evaluate(
      () =>
        new Promise<boolean>((done) => {
          const end = performance.now() + 600;
          const look = () => {
            const moving = [...document.querySelectorAll("main *")].some((element) => {
              const { transform } = getComputedStyle(element);
              return transform !== "none" && transform !== "matrix(1, 0, 0, 1, 0, 0)";
            });
            if (moving || performance.now() > end) done(moving);
            else requestAnimationFrame(look);
          };
          look();
        }),
    );
    await answer(page, "·Yes");
    await sees(page, "¤That is right");
    expect(await moved).toBe(reducedMotion === "no-preference");
  }
});

test("can be taken from the guess to the next segment with the keyboard (B18)", async ({
  openLesson,
}) => {
  const page = await openLesson();
  const keyTo = async (role: "button" | "radio", name: string, key: string) => {
    const target = page.getByRole(role, { name, exact: role === "button" }).last();
    for (let tabs = 0; tabs < 40; tabs++) {
      if (await target.evaluate((element) => element === document.activeElement)) {
        return page.keyboard.press(key);
      }
      await page.keyboard.press("Tab");
    }
    throw new Error(`Tab never reached ${name}`);
  };
  await keyTo("radio", "·Two", "Space");
  await keyTo("button", "¤This is my guess", "Enter");
  await keyTo("button", "·Press me", "Enter");
  await keyTo("button", "¤Show me why", "Enter");
  await keyTo("button", "¤Test yourself", "Enter");
  const options = page.getByRole("radiogroup", { name: "·Question one" });
  await options.getByRole("radio").first().focus();
  while (!(await options.getByRole("radio", { name: "·Yes" }).isChecked())) {
    await page.keyboard.press("ArrowDown");
  }
  await keyTo("button", "¤Check", "Enter");
  await sees(page, "¤That is right");
  await keyTo("button", "¤Next", "Enter");
  await sees(page, "·Segment two");
});
