import { readFile } from "node:fs/promises";
import type { Page } from "playwright";
import { afterAll, beforeAll, expect, test as base } from "vitest";
import { reach, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

type Options = { phone?: boolean; still?: boolean; lesson?: string };
type Open = (options?: Options) => Promise<Page>;

/** `open` shows the game of the car, or a lesson with this source. Its time stands still until the test moves it on. */
const test = base.extend<{ open: Open }>({
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  open: async ({}, provide) => {
    const visitor = shop.visitor();
    await provide(async ({ phone, still, lesson } = {}) => {
      const file = await (lesson ? shop.written("own-game", lesson) : shop.library("game"));
      const page = await visitor.open(file, {
        reducedMotion: still ? "reduce" : "no-preference",
        viewport: { width: 1000, height: 720 },
        ...(phone && { hasTouch: true, isMobile: true, viewport: { width: 390, height: 720 } }),
      });
      await page.clock.install();
      await page.clock.pauseAt(Date.now() + 1000);
      await reach(page);
      return page;
    });
    await visitor.close();
  },
});

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
/** The metres between the car and the wall. */
const distance = async (page: Page) =>
  Number.parseFloat(await page.getByRole("definition").nth(1).innerText());

test("moves only between Start and the end of the round (B94)", async ({ open }) => {
  const page = await open();
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(60);

  await press(page, "Start");
  await page.clock.runFor(1000);
  const driven = await distance(page);
  expect(driven).toBeLessThan(55);

  await press(page, "¤Pause");
  const paused = await distance(page);
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(paused);
  await press(page, "Go on");
  await page.clock.runFor(500);
  expect(await distance(page)).toBeLessThan(paused);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await distance(page);
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(hidden);

  await press(page, "Start again");
  await page.clock.runFor(500);
  expect(await distance(page)).toBeGreaterThan(54);
});

/** Holds the brake for as long as `during` takes, with one kind of control and nothing else. */
const BRAKE = {
  keyboard: async (page: Page, during: () => Promise<void>) => {
    await page.keyboard.down("ArrowLeft");
    await during();
    await page.keyboard.up("ArrowLeft");
  },
  mouse: async (page: Page, during: () => Promise<void>) => {
    await page.getByRole("button", { name: "Brake" }).hover();
    await page.mouse.down();
    await during();
    await page.mouse.up();
  },
  touch: async (page: Page, during: () => Promise<void>) => {
    const box = (await page.getByRole("button", { name: "Brake" }).boundingBox())!;
    const finger = await page.context().newCDPSession(page);
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await during();
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  },
};

const START = {
  keyboard: (page: Page) => page.getByRole("button", { name: "Start", exact: true }).press("Enter"),
  mouse: (page: Page) => page.getByRole("button", { name: "Start", exact: true }).click(),
  touch: (page: Page) => page.getByRole("button", { name: "Start", exact: true }).tap(),
};

test.for(["keyboard", "mouse", "touch"] as const)(
  "plays a whole round with the %s alone",
  async (control, { open }) => {
    const page = await open({ phone: control === "touch" });
    await START[control](page);
    await page.clock.runFor(4500);
    await BRAKE[control](page, () => page.clock.runFor(2500));
    await page.getByText("The car stopped in the green place.").waitFor();
  },
);

test("shows its quantities and whether the round succeeded (B96)", async ({ open }) => {
  const page = await open();
  expect(await page.getByRole("definition").allInnerTexts()).toEqual(["36 km/h", "60.0 m"]);
  await press(page, "Start");
  await page.clock.runFor(7000);
  await page.getByRole("status").getByText("It did not work").waitFor();
  expect(await page.getByRole("definition").allInnerTexts()).toEqual(["36 km/h", "0.0 m"]);

  await press(page, "Start again");
  await page.clock.runFor(4500);
  await BRAKE.keyboard(page, () => page.clock.runFor(2500));
  await page.getByRole("status").getByText("It worked").waitFor();
  expect((await page.getByRole("definition").allInnerTexts())[0]).toBe("0 km/h");
});

test("holds the engine and its license only in a lesson with a game", async () => {
  const holds = async (name: string) => {
    const text = await readFile(await shop.library(name), "utf8");
    return ["Copyright (c) 2013, Erik Onarheim", "excaliburjs.com"].map((part) =>
      text.includes(part),
    );
  };
  expect(await holds("game")).toEqual([true, true]);
  expect(await holds("controls")).toEqual([false, false]);
});

/** All quantities that the page shows. */
const quantities = (page: Page) => page.getByRole("definition").allInnerTexts();

test("is played step by step under reduced motion (B97)", async ({ open }) => {
  const page = await open({ still: true });
  await press(page, "Start");
  await page.clock.runFor(1000);
  expect(await quantities(page)).toEqual(["36 km/h", "60.0 m"]);
  await press(page, "¤Next step");
  expect(await quantities(page)).toEqual(["36 km/h", "55.0 m"]);

  await press(page, "Brake");
  await page.clock.runFor(1000);
  expect(await quantities(page)).toEqual(["36 km/h", "55.0 m"]);
  await press(page, "¤Next step");
  expect((await quantities(page))[0]).toBe("25 km/h");
  await press(page, "Brake");
  await press(page, "¤Next step");
  expect((await quantities(page))[0]).toBe("25 km/h");
});

test("gives the same result in both ways (B97)", async ({ open }) => {
  const moving = await open();
  await press(moving, "Start");
  while ((await distance(moving)) > 15) await moving.clock.runFor(16);
  await BRAKE.keyboard(moving, () => moving.clock.runFor(2500));
  const result = await quantities(moving);

  const still = await open({ still: true });
  await press(still, "Start");
  for (let step = 0; step < 9; step += 1) await press(still, "¤Next step");
  expect(await distance(still)).toBe(15);
  await still.keyboard.press("ArrowLeft");
  for (let step = 0; step < 4; step += 1) await press(still, "¤Next step");
  await still.getByText("The car stopped in the green place.").waitFor();
  expect(await quantities(still)).toEqual(result);
});

test("goes on from the same state after a switch (B97)", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(1000);
  await press(page, "Step by step");
  const before = await distance(page);
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(before);
  await press(page, "¤Next step");
  const after = await distance(page);
  expect(after).toBeCloseTo(before - 5, 5);

  await press(page, "Step by step");
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(after);
  await press(page, "Go on");
  await page.clock.runFor(1000);
  expect(await distance(page)).toBeLessThan(after - 5);
});

/** Counts its updates, and shows the color that it would draw with. */
const PLAIN = `import { Game } from "@/blocks/game.tsx";
import { page } from "../../../examples/libraries/page.tsx";
export default page("Count", (
  <Game
    label="Count"
    size={[100, 50]}
    actions={[{ id: "stop", label: "Stop", key: "s" }]}
    levels={[1, 2]}
    begin={(round, by) => {
      let count = 0;
      const show = () => round.show({ Count: String(count), Color: round.color("--foreground").toHex() });
      show();
      return () => {
        count += by;
        show();
        if (round.held("stop")) round.end(true, "Stopped.");
      };
    }}
  />
));
`;

test("has a switch to step by step only when the lesson asks for it (B97)", async ({ open }) => {
  const asked = await open();
  await asked.getByRole("button", { name: "Step by step" }).waitFor();
  const plain = await open({ lesson: PLAIN });
  await plain.getByRole("button", { name: "Start", exact: true }).waitFor();
  expect(await plain.getByRole("button", { name: "Step by step" }).count()).toBe(0);
});

test.for(["succeeds", "fails"] as const)(
  "ends the try when the first round %s (B95)",
  async (result, { open }) => {
    const page = await open();
    const why = page.getByRole("button", { name: "¤Show me why" });
    await press(page, "Start");
    await page.clock.runFor(4500);
    expect(await why.isEnabled()).toBe(false);
    if (result === "succeeds") await BRAKE.keyboard(page, () => page.clock.runFor(2500));
    else await page.clock.runFor(2500);
    await page
      .getByRole("status")
      .getByText(result === "succeeds" ? "It worked" : "It did not work")
      .waitFor();
    expect(await why.isEnabled()).toBe(true);
    await press(page, "Start again");
    await page.clock.runFor(1000);
    expect(await distance(page)).toBeLessThan(55);
  },
);

test("opens the next level after any round (B98)", async ({ open }) => {
  const page = await open();
  const second = page.getByRole("button", { name: "Level 2" });
  expect(await second.isEnabled()).toBe(false);
  await press(page, "Start");
  await page.clock.runFor(7000);
  await page.getByText("It did not work").waitFor();

  await press(page, "Next level");
  await page.clock.runFor(1000);
  expect(await quantities(page)).toEqual(["72 km/h", "60.0 m"]);
  await press(page, "Start");
  await page.clock.runFor(4000);
  await page.getByText("It did not work").waitFor();
  expect(await page.getByRole("button", { name: "Next level" }).count()).toBe(0);

  await press(page, "Level 1");
  await page.getByText("60.0 m").waitFor();
  expect(await quantities(page)).toEqual(["36 km/h", "60.0 m"]);
  expect(await second.isEnabled()).toBe(true);
});

test("comes back to the level and not to the round (B98)", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(7000);
  await press(page, "Next level");
  await press(page, "Start");
  await page.clock.runFor(1000);
  expect(await distance(page)).toBeLessThan(45);

  await page.reload();
  await page.getByText("60.0 m").waitFor();
  expect(await quantities(page)).toEqual(["72 km/h", "60.0 m"]);
  expect(await page.getByRole("button", { name: "Level 2" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(await page.getByRole("button", { name: "¤Show me why" }).isEnabled()).toBe(true);
});

test("goes on in full screen and in the other theme", async ({ open }) => {
  const page = await open({ lesson: PLAIN });
  await press(page, "Start");
  await page.clock.runFor(1000);
  const [count, color] = await quantities(page);
  expect(Number(count)).toBeGreaterThan(50);
  await press(page, "Full screen");
  await page.getByRole("button", { name: "Leave full screen" }).waitFor();
  expect(await quantities(page)).toEqual([count, color]);

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByText(color!).waitFor({ state: "hidden" });
  expect((await quantities(page))[0]).toBe(count);
  await page.clock.runFor(1000);
  expect(Number((await quantities(page))[0])).toBeGreaterThan(Number(count) + 50);

  await page.keyboard.press("s");
  await page.clock.runFor(100);
  await page.getByText("Stopped.").waitFor();
});

test("lets go of a key when the window loses the focus", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(1000);
  await page.keyboard.down("ArrowLeft");
  await page.clock.runFor(500);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const speed = (await quantities(page))[0];
  expect(speed).not.toBe("36 km/h");
  await page.clock.runFor(500);
  expect((await quantities(page))[0]).toBe(speed);
});
