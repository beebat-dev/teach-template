import type { Page } from "playwright";
import { afterAll, beforeAll, expect, test as base } from "vitest";
import { workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

const LASTING = `import { useState } from "react";
import { FullScreen } from "@/blocks/full-screen.tsx";
import { page } from "../../../examples/libraries/page.tsx";

const COUNTER = "<button onclick='this.textContent = ++n'>0</button><script>n = 0</script>";

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div className="h-60 full-screen:h-full">
      <button onClick={() => setCount(count + 1)}>Counted {count}</button>
      <iframe title="Player" srcDoc={COUNTER} />
    </div>
  );
}

export default page("Lasting", <FullScreen label="Lasting"><Counter /></FullScreen>);
`;

const IN_THE_SANDBOX = `import { cloneElement } from "react";
import { FullScreen } from "@/blocks/full-screen.tsx";
import lesson from "../../../examples/libraries/full-screen.tsx";

export default cloneElement(lesson, {
  sandbox: <FullScreen label="Free play"><p>Play with it</p></FullScreen>,
});
`;

const WRITTEN: Record<string, string> = { lasting: LASTING, sandbox: IN_THE_SANDBOX };

/** What the part fills. In the window the browser has no full screen, as on an iPhone. */
type Filled = "screen" | "window";
type Show = (name: string, filled: Filled, width?: number) => Promise<Page>;

/** `show` opens a page with a part that has a full screen. The test fails when the page reports an error. */
const test = base.extend<{ show: Show }>({
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  show: async ({}, provide) => {
    const visitor = shop.visitor();
    await provide(async (name, filled, width = 1000) => {
      const source = WRITTEN[name];
      const file = await (source ? shop.written(name, source) : shop.library(name));
      const page = await visitor.open(file, { viewport: { width, height: 720 } });
      if (filled === "window") {
        await page.addInitScript(() =>
          Reflect.deleteProperty(Element.prototype, "requestFullscreen"),
        );
        await page.reload();
      }
      await page.getByRole("radio", { name: "Yes" }).click();
      await page.getByRole("button", { name: "¤This is my guess" }).click();
      return page;
    });
    await visitor.close();
  },
});

const enter = (page: Page) => page.getByRole("button", { name: "Full screen", exact: true });
const leave = (page: Page) => page.getByRole("button", { name: "Leave full screen" });
const part = (page: Page, label: string) => page.getByRole("group", { name: label });

/** Whether the part is what a person sees at every place of the window. */
const fills = (page: Page, label: string) =>
  part(page, label).evaluate((element) =>
    [0.02, 0.25, 0.5, 0.75, 0.98].every((x) =>
      [0.02, 0.25, 0.5, 0.75, 0.98].every((y) =>
        element.contains(document.elementFromPoint(innerWidth * x, innerHeight * y)),
      ),
    ),
  );

test.for([
  ["screen", 1000],
  ["screen", 390],
  ["window", 1000],
  ["window", 390],
] as const)(
  "fills the %s and can be operated in both sizes, %i pixels wide (B74, B75)",
  async ([filled, width], { show }) => {
    const page = await show("full-screen", filled, width);
    const dot = page.getByRole("button", { name: "Dot" });
    await dot.click();
    await page.getByText("1 of 3 caught").waitFor();
    expect(await fills(page, "Catch the dot")).toBe(false);

    await enter(page).click();
    await leave(page).waitFor();
    expect(await fills(page, "Catch the dot")).toBe(true);
    expect(await page.evaluate(() => document.fullscreenElement !== null)).toBe(
      filled === "screen",
    );
    await dot.click();
    await page.getByText("2 of 3 caught").waitFor();
  },
);

test.for(["screen", "window"] as const)(
  "goes on as it was when it fills the %s and when it leaves (B76)",
  async (filled, { show }) => {
    const page = await show("lasting", filled);
    const counter = page.getByRole("button", { name: "Counted" });
    const player = page.frameLocator("iframe").getByRole("button");
    await counter.click();
    await player.click();
    const box = async () => (await counter.locator("..").boundingBox())!;
    expect((await box()).height).toBe(240);

    await enter(page).click();
    await leave(page).waitFor();
    expect(await counter.textContent()).toBe("Counted 1");
    expect(await player.textContent()).toBe("1");
    const { y, height } = await box();
    expect(height).toBeGreaterThan(600);
    expect(y + height).toBe(720);

    await leave(page).click();
    await enter(page).waitFor();
    expect(await counter.textContent()).toBe("Counted 1");
    expect(await player.textContent()).toBe("1");
    expect((await box()).height).toBe(240);
  },
);

// Without a window Chromium does not leave its own full screen on Escape.
test.for([
  ["screen", "the button"],
  ["window", "the button"],
  ["window", "Escape"],
] as const)(
  "leaves the %s with %s to the same place (B77)",
  async ([filled, way], { show, expect }) => {
    const page = await show("full-screen", filled);
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    const place = () => page.evaluate(() => scrollY);
    const before = await place();
    expect(before).toBeGreaterThan(0);

    await enter(page).click();
    await page.getByRole("button", { name: "Dot" }).click();
    if (way === "Escape") await page.keyboard.press("Escape");
    else await leave(page).click();
    await expect
      .poll(() => enter(page).evaluate((button) => button === document.activeElement))
      .toBe(true);
    expect(await place()).toBe(before);
  },
);

test("shows the task and then the way back, and does not leave by itself (B78)", async ({
  show,
  expect,
}) => {
  const page = await show("full-screen", "screen");
  const catching = part(page, "Catch the dot");
  const back = page.getByRole("button", { name: "Back to the lesson" });
  expect(await catching.getByText("Try the part first").count()).toBe(0);
  await enter(page).click();
  await catching.getByText("Try the part first").waitFor();
  expect(await back.count()).toBe(0);

  for (const caught of [1, 2, 3]) {
    await page.getByRole("button", { name: "Dot" }).click();
    await page.getByText(`${caught} of 3 caught`).waitFor();
  }
  await back.waitFor();
  expect(await leave(page).isVisible()).toBe(true);
  await back.click();
  await enter(page).waitFor();
  expect(await page.getByRole("button", { name: "¤Show me why" }).isEnabled()).toBe(true);
});

test("shows no task and no way back to it where there is none (B78)", async ({ show, expect }) => {
  const page = await show("sandbox", "screen");
  await page.getByRole("button", { name: "¤Too easy, skip" }).click();
  await enter(page).click();
  await leave(page).waitFor();
  expect(await part(page, "Free play").innerText()).toMatch(/^Leave full screen\s+Play with it$/);
});
