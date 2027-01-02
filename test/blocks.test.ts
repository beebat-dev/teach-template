import type { Locator, Page } from "playwright";
import { afterAll, beforeAll, expect, type ExpectStatic, test as base } from "vitest";
import { equals } from "../src/blocks/equals.ts";
import { serve, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

type OpenOptions = {
  dark?: boolean;
  still?: boolean;
  clock?: boolean;
  served?: boolean;
  phone?: boolean;
};
type Open = (name: string, options?: OpenOptions) => Promise<Page>;

/** `open` shows the part of one library page. The test fails when a page reports an error. */
const test = base.extend<{ open: Open }>({
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  open: async ({}, provide) => {
    const visitor = shop.visitor();
    await provide(async (name, { dark, still, clock, served, phone } = {}) => {
      const file = await shop.library(name);
      const page = await visitor.open(file, {
        colorScheme: dark ? "dark" : "light",
        reducedMotion: still ? "reduce" : "no-preference",
        ...(phone && { hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } }),
      });
      if (clock) {
        await page.clock.install();
        // Without a pause real time counts as well, and a slow machine runs into the limit.
        await page.clock.pauseAt(Date.now() + 1000);
      }
      if (served) await serve(page, file, "http://127.0.0.1/lesson/");
      await reach(page);
      return page;
    });
    await visitor.close();
  },
});

/** Passes the guess, so that the part appears. */
async function reach(page: Page) {
  await page.getByRole("radio", { name: "Yes" }).click();
  await page.getByRole("button", { name: "¤This is my guess" }).click();
  await page.getByRole("button", { name: "I have tried it" }).waitFor();
}

const run = (page: Page) => page.getByRole("button", { name: "¤Run" }).click();
test.for([
  ["code-to-edit", "16"],
  ["sql", "plum"],
  ["python", "16"],
] as const)("runs the code of %s", async ([name, printed], { open }) => {
  const page = await open(name);
  await run(page);
  await page.getByRole("status").getByText(printed).waitFor();
});

const type = (page: Page, language: string, code: string) =>
  page.getByRole("textbox", { name: language }).fill(code);

test.for([
  ["code-to-edit", "JavaScript", "while (true) {}", "console.log('alive')"],
  [
    "sql",
    "SQL",
    "with recursive n(x) as (select 1 union all select x + 1 from n) select count(*) from n;",
    "select 'alive';",
  ],
  ["python", "Python", "while True: pass", "print('alive')"],
] as const)(
  "stops endless code of %s and keeps the answers",
  async ([name, language, endless, next], { open }) => {
    const page = await open(name, { clock: true });
    await type(page, language, endless);
    await run(page);
    await page.getByText("¤Running").waitFor();
    await page.clock.runFor(9_500);
    expect(await page.getByText("¤Running").count()).toBe(1);
    await page.clock.runFor(600);
    await page.getByText("¤It ran for more than 10 seconds and was stopped.").waitFor();
    expect(await page.getByText("¤Noted: Yes").count()).toBe(1);
    await type(page, language, next);
    await run(page);
    await page.getByRole("status").getByText("alive").first().waitFor();
  },
);

test("keeps typed code away from the lesson", async ({ open }) => {
  const page = await open("code-to-edit", { served: true });
  await type(
    page,
    "JavaScript",
    `const tries = {
      page: () => document.body.innerHTML,
      answers: () => localStorage.length,
      address: () => (self.location.href + self.origin).match(/127[.]0[.]0[.]1/)[0],
      trace: () => new Error().stack.match(/127[.]0[.]0[.]1/)[0],
      submission: () => fetch("/lesson/", { method: "POST" }),
      databases: () => indexedDB.open("lesson"),
    };
    for (const [name, attempt] of Object.entries(tries)) {
      try { await attempt(); console.log("reached the " + name); } catch { console.log("no " + name); }
    }`,
  );
  await run(page);
  await page.getByRole("status").getByText("databases").waitFor();
  const printed = await page.getByRole("status").innerText();
  expect(printed.split("\n")).toEqual([
    "no page",
    "no answers",
    "no address",
    "no trace",
    "no submission",
    "no databases",
  ]);
});

/** One page for each row of the table in the Spec. */
const LIBRARIES = [
  "controls",
  "icons",
  "movement",
  "dragging",
  "table",
  "chart",
  "chart-to-drag",
  "chart-to-complete",
  "flow",
  "timeline",
  "tree",
  "map",
  "three-d",
  "physics",
  "geometry",
  "formula",
  "latex",
  "code-to-read",
  "code-to-edit",
  "sql",
  "python",
  "pinyin",
  "full-screen",
] as const;

test.for(LIBRARIES)("shows %s from disk and offline", async (name, { open }) => {
  const page = await open(name);
  const part = page.getByTestId("part");
  await part.locator(":visible").first().waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "I have tried it" }).click();
  await page.getByRole("button", { name: "¤Show me why" }).click();
  await page.getByText("The page holds everything that the part needs.").waitFor();
});

test("styles a lesson whose folder git ignores", async ({ open }) => {
  // Tailwind reads this file as well, so the class is not written out here.
  const source = `import { page } from "../../../examples/libraries/page.tsx";
export default page("A width", <p className="w-[${100 + 37}px]">As wide as it says</p>);\n`;
  await shop.written("own-style", source);
  const page = await open("own-style");
  expect((await page.getByText("As wide as it says").boundingBox())!.width).toBe(137);
});

test("drags a point with a finger and leaves the page where it is", async ({ open }) => {
  const page = await open("chart-to-drag", { phone: true });
  const point = page.getByRole("slider", { name: "Tuesday" });
  await point.scrollIntoViewIfNeeded();
  const box = (await point.boundingBox())!;
  const before = await page.evaluate(() => window.scrollY);
  const finger = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = (kind: "touchStart" | "touchMove" | "touchEnd", up = 0) =>
    finger.send("Input.dispatchTouchEvent", {
      type: kind,
      touchPoints: kind === "touchEnd" ? [] : [{ x, y: y - up }],
    });
  await touch("touchStart");
  for (let up = 15; up <= 90; up += 15) await touch("touchMove", up);
  await touch("touchEnd");
  expect(Number(await point.getAttribute("aria-valuenow"))).toBeGreaterThan(6);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("lets a person drag a point with the mouse and with the keyboard", async ({ open }) => {
  const page = await open("chart-to-drag");
  const point = page.getByRole("slider", { name: "Tuesday" });
  expect(await point.getAttribute("aria-valuetext")).toBe("4 cups");
  await point.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await point.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2, y - 60, { steps: 4 });
  await page.mouse.up();
  const dragged = Number(await point.getAttribute("aria-valuenow"));
  expect(dragged).toBeGreaterThan(4);
  await point.press("ArrowDown");
  expect(Number(await point.getAttribute("aria-valuenow"))).toBe(dragged - 1);
  await page.getByText(`Mean: ${((2 + dragged - 1 + 6) / 3).toFixed(1)} cups`).waitFor();
});

test.for(["mouse", "keyboard"] as const)(
  "lets a person complete a line with the %s before the real one appears",
  async (way, { open }) => {
    const page = await open("chart-to-complete");
    const confirm = page.getByRole("button", { name: "¤This is my guess" });
    const unknown = page.getByRole("slider");
    expect(await unknown.count()).toBe(3);
    expect(await confirm.isDisabled()).toBe(true);
    if (way === "mouse") {
      await confirm.scrollIntoViewIfNeeded();
      const from = (await unknown.first().boundingBox())!;
      const to = (await unknown.last().boundingBox())!;
      await page.mouse.move(from.x + from.width / 2, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y - 40, { steps: 3 });
      await page.mouse.up();
    } else {
      for (const point of await unknown.all()) await point.press("ArrowUp");
    }
    expect(await page.getByText("¤The real line").count()).toBe(0);
    await confirm.click();
    await page.getByText("¤The real line").waitFor();
    await page.getByText(/^You drew \d+, \d+, \d+$/).waitFor();
  },
);

/** What the keyboard does to a part, and what must be different then. */
const BY_KEYBOARD: Record<string, (page: Page, expect: ExpectStatic) => Promise<void>> = {
  async controls(page) {
    await focus(page, page.getByRole("slider"));
    await page.keyboard.press("ArrowRight");
    await page.getByText("Speed 6").waitFor();
  },
  async movement(page) {
    await focus(page, page.getByRole("button", { name: "Swap" }));
    await page.keyboard.press("Enter");
    await page.getByText("b, a, c").waitFor();
  },
  async dragging(page) {
    await focus(page, page.getByRole("button", { name: "Egg" }));
    for (const key of ["Space", "ArrowDown", "Space"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(350);
    }
    await page.getByText("Caterpillar, Egg, Butterfly").waitFor();
  },
  async table(page) {
    await focus(page, page.getByRole("button", { name: "Height" }));
    await page.keyboard.press("Enter");
    await page.getByRole("row").nth(1).getByText("Fuji").waitFor();
  },
  async chart(page) {
    await focus(page, page.getByRole("application"));
    await page.keyboard.press("ArrowRight");
    await page.locator(".recharts-tooltip-wrapper").getByText("5,288").waitFor();
  },
  async flow(page) {
    await focus(page, page.getByRole("button", { name: "Cloud" }));
    await page.keyboard.press("Enter");
    await page.getByText("Picked: Cloud").waitFor();
  },
  async timeline(page) {
    await focus(page, page.getByRole("button", { name: /Moon landing/ }));
    await page.keyboard.press("Enter");
    await page.getByText("Two people walked on the Moon.").waitFor();
  },
  async tree(page) {
    await focus(page, page.getByRole("button", { name: "Mammals" }));
    await page.keyboard.press("Enter");
    await page.getByText("Whale").waitFor({ state: "detached" });
  },
  async map(page) {
    await focus(page, page.getByRole("button", { name: "Lisbon" }));
    await page.keyboard.press("Enter");
    await page.getByText("Picked: Lisbon").waitFor();
  },
  async "three-d"(page, expect) {
    const scene = page.getByRole("group", { name: "A cube" });
    await focus(page, scene);
    const before = await scene.locator("canvas").screenshot();
    for (let press = 0; press < 4; press++) await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => before.equals(await scene.locator("canvas").screenshot()))
      .toBe(false);
  },
  async physics(page) {
    await focus(page, page.getByRole("slider", { name: "¤Moment" }));
    await page.keyboard.press("End");
    await page.getByText("Height 0.5 m").waitFor();
  },
  async geometry(page, expect) {
    await focus(page, page.locator("[data-point=C]"));
    const before = await page.getByTestId("area").innerText();
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => page.getByTestId("area").innerText()).not.toBe(before);
  },
  async "code-to-read"(page) {
    await focus(page, page.getByRole("button", { name: "¤Next step" }));
    await page.keyboard.press("Enter");
    await page.getByText("Only the row that fits is left.").waitFor();
  },
  async "code-to-edit"(page, expect) {
    await focus(page, page.getByRole("textbox", { name: "JavaScript" }));
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.getByRole("status").getByText("16").waitFor();
    await page.keyboard.press("Tab");
    expect(await page.getByRole("button", { name: "¤Run" }).evaluate(isFocused)).toBe(true);
  },
};

const isFocused = (element: Element) => element === document.activeElement;

/** Presses Tab until the element has the focus, so an element that Tab passes by fails the test. */
async function focus(page: Page, element: Locator) {
  for (let press = 0; press < 40; press++) {
    if (await element.evaluate(isFocused)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never reached the element.");
}

test.for(Object.keys(BY_KEYBOARD))(
  "works with the keyboard alone: %s",
  async (name, { open, expect: ours }) => {
    await BY_KEYBOARD[name]!(await open(name), ours);
  },
);

test("shows the end of a movement at once under reduced motion", async ({ open }) => {
  const page = await open("physics", { still: true });
  await page.getByText("Height 10.0 m").waitFor();
  await page.getByRole("button", { name: "¤Play" }).click();
  await page.getByText("Height 0.5 m").waitFor({ timeout: 500 });
});

test("embeds only the Kai-style characters a page uses", async ({ open }) => {
  const page = await open("kai");
  const drawn = await page.evaluate(async () => {
    await document.fonts.load('40px "Lesson Kai"', "春龙");
    const ink = (character: string, font: string) => {
      const canvas = new OffscreenCanvas(60, 60);
      const pen = canvas.getContext("2d")!;
      pen.font = `40px ${font}`;
      pen.fillText(character, 5, 45);
      return pen.getImageData(0, 0, 60, 60).data.join();
    };
    // Without a Chinese font on the machine, a missing character is the empty box of the Kai font.
    const box = ink("\u0378", '"Lesson Kai", sans-serif');
    const embedded = (character: string) => {
      const kai = ink(character, '"Lesson Kai", sans-serif');
      return kai !== ink(character, "sans-serif") && kai !== box;
    };
    return {
      quoted: [..."国破山河在，城春草木深。"].map(embedded),
      other: [..."龙杜甫"].map(embedded),
    };
  });
  expect(drawn).toEqual({ quoted: Array(12).fill(true), other: [false, false, false] });
});

test.for([
  ["x^2+2x+1", "(x+1)²"],
  ["x^2+2x+1", "1 + x(x + 2)"],
  ["1/2 m v^2", "mv²/2"],
  ["a(b+c)", "ab + ac"],
  ["sin(x)^2", "1 − cos(x)^2"],
  ["sqrt(x)/2", "0.5 √x"],
  ["2π r", "2 * pi * r"],
] as const)("accepts a formula equal to %s: %s", ([expected, answer]) => {
  expect(equals(expected)(answer)).toBe(true);
});

test.for([
  ["x^2+2x+1", "x^2+1"],
  ["x^2", "x^2 + x(x-1)(x-2)(x-3)(x+1)"],
  ["x", "abs(x)"],
  ["x", "y"],
  ["1/x", "x/0"],
  ["x+1", "x+"],
  ["x+1", ""],
] as const)("refuses a formula that differs from %s: %s", ([expected, answer]) => {
  expect(equals(expected)(answer)).toBe(false);
});
