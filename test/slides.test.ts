import type { BrowserContextOptions, Page } from "playwright";
import { afterAll, beforeAll, expect, test as base } from "vitest";
import { reach, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;
let file: string;

beforeAll(async () => {
  shop = await workshop();
  file = await shop.library("slides");
});

afterAll(() => shop?.close());

type Open = (options?: BrowserContextOptions) => Promise<Page>;

/** Opens the example and goes on to the explanation, which holds the slides. */
const test = base.extend<{ openSlides: Open }>({
  // oxlint-disable-next-line no-empty-pattern -- Vitest reads the needed fixtures from the pattern.
  openSlides: async ({}, provide) => {
    const visitor = shop.visitor();
    await provide(async (options) => {
      const page = await visitor.open(file, options);
      await reach(page);
      await page.getByRole("button", { name: "I have tried it" }).click();
      await page.getByRole("button", { name: "¤Show me why" }).click();
      await slides(page).waitFor();
      return page;
    });
    await visitor.close();
  },
});

const slides = (page: Page) => page.getByRole("group", { name: "How a lock lifts a boat" });
const next = (page: Page) => slides(page).getByRole("button", { name: "¤Next step" });
const previous = (page: Page) => slides(page).getByRole("button", { name: "¤Previous step" });
const at = (page: Page, position: string) => slides(page).getByText(position).waitFor();

/** Waits until the page was drawn that many times. */
const drawn = (page: Page, times: number) =>
  page.evaluate(async (left) => {
    for (; left > 0; left--) await new Promise(requestAnimationFrame);
  }, times);

test("turns the slides with the buttons and stops at both ends (B102)", async ({ openSlides }) => {
  const page = await openSlides();
  /** Where both buttons are in the slides, taken at once because the step may still be moving in. */
  const row = () =>
    slides(page).evaluate((group) => {
      const from = group.getBoundingClientRect();
      const buttons = [...group.querySelectorAll("button")].map((one) =>
        one.getBoundingClientRect(),
      );
      return buttons.map(({ x, y }) => [Math.round(x - from.x), Math.round(y - from.y)]);
    });
  await at(page, "1 / 5");
  expect(await previous(page).isDisabled()).toBe(true);
  const first = await row();

  for (const position of ["2 / 5", "3 / 5", "4 / 5", "5 / 5"]) {
    expect(await next(page).isDisabled()).toBe(false);
    await next(page).click();
    await at(page, position);
    expect(await row()).toEqual(first);
  }
  expect(await next(page).isDisabled()).toBe(true);
  await slides(page).getByText("A higher hill takes more locks").waitFor();
  expect(await slides(page).getByText("The lower gate is open").count()).toBe(0);

  await previous(page).click();
  await at(page, "4 / 5");
});

test("turns the slides with the arrow keys only inside them (B103)", async ({ openSlides }) => {
  const page = await openSlides();
  const picture = (await slides(page).getByRole("img").boundingBox())!;
  await page.mouse.move(picture.x + 200, picture.y + 50);
  await page.mouse.down();
  await page.mouse.move(picture.x + 20, picture.y + 50, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press("ArrowRight");
  await at(page, "1 / 5");

  await next(page).focus();
  for (const position of ["2 / 5", "3 / 5", "4 / 5", "5 / 5"]) {
    await page.keyboard.press("ArrowRight");
    await at(page, position);
  }
  // Chromium takes the focus off a disabled button only when it draws the page again.
  await drawn(page, 3);
  await page.keyboard.press("ArrowRight");
  await at(page, "5 / 5");
  await page.keyboard.press("ArrowLeft");
  await at(page, "4 / 5");
  await page.keyboard.press("ArrowRight");
  await at(page, "5 / 5");

  await slides(page).getByRole("slider", { name: "Locks" }).focus();
  await page.keyboard.press("ArrowLeft");
  await slides(page).getByRole("img", { name: "A hill, locks: 2" }).waitFor();
  await at(page, "5 / 5");
});

test("changes the same picture in place and replaces another one (B104)", async ({
  openSlides,
}) => {
  const page = await openSlides({ reducedMotion: "reduce" });
  const picture = await slides(page).getByRole("img").elementHandle();
  const isThere = () => picture.evaluate((element) => element.isConnected);
  const boat = () => picture.evaluate((svg) => svg.lastElementChild!.getBoundingClientRect().x);
  const before = await boat();

  await next(page).click();
  await slides(page).getByRole("img", { name: "The boat is in the lock" }).waitFor();
  expect(await isThere()).toBe(true);
  await drawn(page, 2);
  const after = await boat();
  expect(after).toBeGreaterThan(before + 100);
  await drawn(page, 10);
  expect(await boat()).toBe(after);

  for (const position of ["3 / 5", "4 / 5", "5 / 5"]) {
    await next(page).click();
    await at(page, position);
  }
  expect(await isThere()).toBe(false);
});

test.for([
  ["a low page", { width: 1000, height: 720 }],
  ["a phone", { width: 390, height: 720 }],
] as const)("fits on %s without scrolling (B107)", async ([, viewport], { openSlides }) => {
  const page = await openSlides({ viewport });
  const sizeOf = (place: ReturnType<Page["locator"]>) =>
    place.evaluate((element) => getComputedStyle(element).fontSize);
  for (let slide = 1; slide <= 5; slide++) {
    await at(page, `${slide} / 5`);
    // The bar of the lesson covers up to 90 pixels, and the page needs some room around the slide.
    expect((await slides(page).boundingBox())!.height).toBeLessThanOrEqual(600);
    const tooWide = () => document.documentElement.scrollWidth - innerWidth;
    expect(await page.evaluate(tooWide)).toBe(0);
    const sentences = slides(page).getByRole("paragraph");
    expect(await sizeOf(sentences)).toBe(await sizeOf(page.getByRole("main")));
    await next(page).press("Enter");
  }
});

test("lets the person go on from the first slide (B108)", async ({ openSlides }) => {
  const page = await openSlides();
  await at(page, "1 / 5");
  await page.getByRole("button", { name: "¤Test yourself" }).click();
  await page.getByText("What does this part load from the network?").waitFor();
});

const enter = (page: Page) =>
  page.getByRole("button", { name: "Full screen", exact: true }).click();
const leave = (page: Page) => page.getByRole("button", { name: "Leave full screen" }).click();

test("keeps the slide in full screen and after the page was closed (B105)", async ({
  openSlides,
}) => {
  const page = await openSlides();
  await next(page).click();
  await at(page, "2 / 5");
  await enter(page);
  await at(page, "2 / 5");
  await next(page).click();
  await leave(page);
  await at(page, "3 / 5");

  await page.reload();
  await at(page, "3 / 5");
});

test.for([
  ["a wide page", { width: 1280, height: 720 }],
  ["a phone", { width: 390, height: 720 }],
] as const)(
  "turns and operates larger slides in full screen on %s (B106)",
  async ([, viewport], { openSlides }) => {
    const page = await openSlides({ viewport });
    // The box of the picture can have empty space in it, so this takes what is drawn.
    const drawing = () =>
      slides(page)
        .getByRole("img")
        .evaluate((svg) => ({
          boat: svg.lastElementChild!.getBoundingClientRect().width,
          bottom: svg.querySelector("path")!.getBoundingClientRect().bottom,
        }));
    const small = await drawing();
    await enter(page);
    const out = (await page.getByRole("button", { name: "Leave full screen" }).boundingBox())!;
    const large = await drawing();
    expect(large.boat).toBeGreaterThan(small.boat);
    const sentence = (await slides(page).getByText("The canal goes on").boundingBox())!;
    expect(sentence.y - large.bottom).toBeLessThan(40);
    const forward = (await next(page).boundingBox())!;
    expect(forward.x + forward.width).toBeLessThan(out.x);

    await page.keyboard.press("ArrowRight");
    await at(page, "2 / 5");
    for (const position of ["3 / 5", "4 / 5", "5 / 5"]) {
      await next(page).click();
      await at(page, position);
    }
    await slides(page).getByRole("slider", { name: "Locks" }).press("ArrowLeft");
    await slides(page).getByRole("img", { name: "A hill, locks: 2" }).waitFor();
    await at(page, "5 / 5");
    const text = (await slides(page).getByText("A higher hill takes more locks").boundingBox())!;
    expect(text.y + text.height).toBeLessThanOrEqual(viewport.height);
  },
);
