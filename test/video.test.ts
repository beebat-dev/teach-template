import type { Page } from "playwright";
import { afterAll, beforeAll, test } from "vitest";
import { reach, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

const EXAMPLE = 'export { default } from "../../../examples/libraries/video.tsx";\n';

/** What the person sees of the local video: the moment, whether it plays, and the caption. */
const seen = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => {
    const [track] = video.textTracks;
    const cue = track?.mode === "showing" ? track.activeCues?.[0] : undefined;
    return {
      second: Math.floor(video.currentTime),
      plays: !video.paused,
      caption: cue && "text" in cue ? cue.text : undefined,
    };
  });

test("plays an excerpt of a file with captions (B87)", async ({ expect }) => {
  const visitor = shop.visitor();
  const page = await visitor.open(await shop.written("file", EXAMPLE, { assets: true }));
  await reach(page);
  const atStart = { second: 2, plays: false, caption: "Two seconds are over." };
  const atEnd = { second: 4, plays: false, caption: "Now it is three or more." };
  await expect.poll(() => seen(page)).toEqual(atStart);

  await page.locator("video").focus();
  await page.keyboard.press("Space");
  await expect.poll(() => seen(page)).toMatchObject({ plays: true });
  await expect.poll(() => seen(page), { timeout: 4000 }).toEqual(atEnd);

  // Each press goes back by a hundredth of the whole video.
  for (let press = 0; press < 15; press++) await page.keyboard.press("ArrowLeft");
  await expect.poll(() => seen(page)).toMatchObject({ second: 2, plays: false });
  await page.keyboard.press("Space");
  await expect.poll(() => seen(page)).toMatchObject({ plays: true });
  await expect.poll(() => seen(page), { timeout: 4000 }).toEqual(atEnd);
  await visitor.close();
});
