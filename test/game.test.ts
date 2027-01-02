import { readFile } from "node:fs/promises";
import type { Page } from "playwright";
import { afterAll, beforeAll, expect, test as base } from "vitest";
import { reach, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

type Options = {
  phone?: boolean;
  still?: boolean;
  lesson?: string;
  /** Runs in the page before its own scripts. */
  before?: () => void;
};
type Open = (options?: Options) => Promise<Page>;

/** `open` shows the game of the car, or a lesson with this source. Its time stands still until the test moves it on. */
const test = base.extend<{ open: Open }>({
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  open: async ({}, provide) => {
    const visitor = shop.visitor();
    await provide(async ({ phone, still, lesson, before } = {}) => {
      const file = await (lesson ? shop.written("own-game", lesson) : shop.library("game"));
      const page = await visitor.open(file, {
        reducedMotion: still ? "reduce" : "no-preference",
        viewport: { width: 1000, height: 720 },
        ...(phone && { hasTouch: true, isMobile: true, viewport: { width: 390, height: 720 } }),
      });
      if (before) {
        await page.addInitScript(before);
        await page.reload();
      }
      await page.clock.install();
      await page.clock.pauseAt(Date.now() + 1000);
      await reach(page);
      return page;
    });
    await visitor.close();
  },
});

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const quantities = (page: Page) => page.getByRole("definition").allInnerTexts();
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

test("starts at once after the page was busy", async ({ open }) => {
  const page = await open();
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame;
    // A frame that waited while the page was busy comes with the time at which it was due.
    window.requestAnimationFrame = (run) => {
      window.requestAnimationFrame = frame;
      return frame((now) => run(now - 1000));
    };
  });
  await press(page, "Start");
  await page.clock.runFor(1000);
  expect(await distance(page)).toBeLessThan(55);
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

test.for(["keyboard", "mouse", "touch"] as const)(
  "lets go of an action with the %s",
  async (control, { open }) => {
    const page = await open({ phone: control === "touch" });
    await press(page, "Start");
    await BRAKE[control](page, () => page.clock.runFor(500));
    const [speed] = await quantities(page);
    expect(speed).not.toBe("36 km/h");
    await page.clock.runFor(500);
    expect((await quantities(page))[0]).toBe(speed);
  },
);

test("shows its quantities and whether the round succeeded (B96)", async ({ open }) => {
  const page = await open();
  expect(await quantities(page)).toEqual(["36 km/h", "60.0 m"]);
  await press(page, "Start");
  await page.clock.runFor(7000);
  await page.getByRole("status").getByText("It did not work").waitFor();
  expect(await quantities(page)).toEqual(["36 km/h", "0.0 m"]);

  await press(page, "Start again");
  await page.clock.runFor(4500);
  await BRAKE.keyboard(page, () => page.clock.runFor(2500));
  await page.getByRole("status").getByText("It worked").waitFor();
  expect((await quantities(page))[0]).toBe("0 km/h");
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

test("is played step by step under reduced motion (B97)", async ({ open }) => {
  const page = await open({ still: true });
  const picture = () => page.locator("canvas").screenshot();
  await press(page, "Start");
  const before = await picture();
  await page.clock.runFor(1000);
  expect(await quantities(page)).toEqual(["36 km/h", "60.0 m"]);
  expect(before.equals(await picture())).toBe(true);
  await press(page, "¤Next step");
  expect(await quantities(page)).toEqual(["36 km/h", "55.0 m"]);
  expect(before.equals(await picture())).toBe(false);

  await press(page, "Brake");
  await page.clock.runFor(1000);
  expect(await quantities(page)).toEqual(["36 km/h", "55.0 m"]);
  await press(page, "¤Next step");
  expect((await quantities(page))[0]).toBe("25 km/h");
  await press(page, "Brake");
  await press(page, "¤Next step");
  expect((await quantities(page))[0]).toBe("25 km/h");
});

test("is played step by step once the system asks for reduced motion (B97)", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(1000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "¤Next step" }).waitFor();
  const before = await distance(page);
  await page.clock.runFor(1000);
  expect(await distance(page)).toBe(before);
});

test("gives the same result in both ways (B97)", async ({ open }) => {
  const moving = await open();
  await press(moving, "Start");
  while ((await distance(moving)) > 15) await moving.clock.runFor(16);
  await BRAKE.keyboard(moving, () => moving.clock.runFor(2500));
  const result = await quantities(moving);

  const still = await open({ still: true });
  await START.keyboard(still);
  for (let step = 0; step < 9; step += 1) await still.keyboard.press("Enter");
  expect(await distance(still)).toBe(15);
  await still.keyboard.press("ArrowLeft");
  for (let step = 0; step < 4; step += 1) await still.keyboard.press("Enter");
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

/** Counts its updates and those with S held, and shows the color that it would draw with. */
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
      let held = 0;
      const show = () => round.show({ Count: String(count), Held: String(held), Color: round.color("--foreground").toHex() });
      show();
      return () => {
        count += by;
        if (round.held("stop")) held += 1;
        show();
      };
    }}
  />
));
`;
/** The updates of `PLAIN` in which its action was held. */
const held = async (page: Page) => Number((await quantities(page))[1]);

test("hears a letter with Shift, and lets go of it when Shift changes in between", async ({
  open,
}) => {
  const page = await open({ lesson: PLAIN });
  await press(page, "Start");
  await page.keyboard.down("KeyS");
  await page.clock.runFor(200);
  await page.keyboard.down("Shift");
  await page.keyboard.up("KeyS");
  const released = await held(page);
  expect(released).toBeGreaterThan(5);
  await page.clock.runFor(200);
  expect(await held(page)).toBe(released);

  await page.keyboard.down("KeyS");
  await page.clock.runFor(200);
  expect(await held(page)).toBeGreaterThan(released + 5);
});

test("leaves shortcuts, and all keys during a pause, to the browser", async ({ open }) => {
  const page = await open({ lesson: PLAIN });
  /** Whether the game keeps this key from the browser. */
  const takes = async (key: string) => {
    const taken = page.evaluate(
      () =>
        new Promise((resolve) => {
          const listen = (event: KeyboardEvent) => {
            if (event.key !== "s") return;
            window.removeEventListener("keydown", listen);
            resolve(event.defaultPrevented);
            event.preventDefault();
          };
          window.addEventListener("keydown", listen);
        }),
    );
    await page.evaluate(() => 0);
    await page.keyboard.press(key);
    return taken;
  };
  await press(page, "Start");
  expect(await takes("s")).toBe(true);
  for (const shortcut of ["Control+s", "Meta+s", "Alt+s"])
    expect(await takes(shortcut)).toBe(false);
  await press(page, "¤Pause");
  expect(await takes("s")).toBe(false);
});

test("keeps its picture when the browser is zoomed", async ({ open }) => {
  const queries = () => {
    const match = window.matchMedia.bind(window);
    window.matchMedia = (text) => {
      const query = match(text);
      // The browser tells this after a zoom. The page cannot be zoomed without a window.
      if (text.includes("resolution")) {
        window.addEventListener("zoomed", () => query.dispatchEvent(new Event("change")));
      }
      return query;
    };
  };
  const page = await open({ before: queries });
  const picture = page.locator("canvas");
  const drawn = await picture.screenshot();
  const box = await picture.boundingBox();
  await page.evaluate(() => window.dispatchEvent(new Event("zoomed")));
  expect(await picture.boundingBox()).toEqual(box);
  expect(drawn.equals(await picture.screenshot())).toBe(true);
});

test("keeps its picture when the window gets another size", async ({ open }) => {
  const page = await open();
  const picture = page.locator("canvas");
  const drawn = await picture.screenshot();
  const box = await picture.boundingBox();
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.clock.runFor(100);
  expect(await picture.boundingBox()).toMatchObject({ width: box!.width, height: box!.height });
  expect(drawn.equals(await picture.screenshot())).toBe(true);
});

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

test("opens the next level after a round that succeeds (B98)", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(4500);
  await BRAKE.keyboard(page, () => page.clock.runFor(2500));
  await page.getByText("It worked").waitFor();
  expect(await page.getByRole("button", { name: "Level 2" }).isEnabled()).toBe(true);
});

test("opens the next level after a round that fails (B98)", async ({ open }) => {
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

  await page.goto(`${page.url()}#again`);
  await page.reload();
  await reach(page);
  expect(await quantities(page)).toEqual(["36 km/h", "60.0 m"]);
});

test("goes on in full screen and in the other theme", async ({ open }) => {
  const page = await open({ lesson: PLAIN });
  await press(page, "Start");
  await page.clock.runFor(1000);
  await page.keyboard.down("s");
  await page.clock.runFor(200);
  const [count, stopped, color] = await quantities(page);
  expect(Number(count)).toBeGreaterThan(60);
  await press(page, "Full screen");
  await page.getByRole("button", { name: "Leave full screen" }).waitFor();
  expect(await quantities(page)).toEqual([count, stopped, color]);

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByText(color!).waitFor({ state: "hidden" });
  expect((await quantities(page)).slice(0, 2)).toEqual([count, stopped]);
  await page.clock.runFor(1000);
  expect(Number((await quantities(page))[0])).toBeGreaterThan(Number(count) + 50);
  expect(await held(page)).toBeGreaterThan(Number(stopped) + 50);
});

test("keeps the result of a round in the other theme", async ({ open }) => {
  const page = await open();
  await press(page, "Start");
  await page.clock.runFor(7000);
  await page.getByText("The car hit the wall.").waitFor();
  const picture = () => page.locator("canvas").screenshot();
  const light = await picture();
  await page.emulateMedia({ colorScheme: "dark" });
  while (light.equals(await picture())) await page.clock.runFor(16);
  expect(await page.getByText("The car hit the wall.").count()).toBe(1);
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
