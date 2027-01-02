import type { Page, Route } from "playwright";
import { afterAll, beforeAll, test } from "vitest";
import { reach, serve, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

const EXAMPLE = 'export { default } from "../../../examples/libraries/video.tsx";\n';

const COUNTER = "A test picture that counts seconds";
const counter = (page: Page) => page.getByRole("group", { name: COUNTER }).getByLabel(COUNTER);

/** What the person sees of the local video: the moment, whether it plays, and the caption. */
const seen = (page: Page) =>
  counter(page).evaluate((video: HTMLVideoElement) => {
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

  await counter(page).focus();
  await page.keyboard.press("Space");
  await expect.poll(() => seen(page)).toMatchObject({ plays: true });
  await expect.poll(() => seen(page), { timeout: 4000 }).toEqual(atEnd);

  await page.keyboard.press("Space");
  await expect.poll(() => seen(page)).toMatchObject({ second: 5, plays: true });
  await page.keyboard.press("Space");

  // Each press goes back by a hundredth of the whole video.
  for (let press = 0; press < 60 && (await seen(page)).second > 2; press++)
    await page.keyboard.press("ArrowLeft");
  await expect.poll(() => seen(page)).toMatchObject({ second: 2, plays: false });
  await page.keyboard.press("Space");
  await expect.poll(() => seen(page)).toMatchObject({ plays: true });
  await expect.poll(() => seen(page), { timeout: 4000 }).toEqual(atEnd);
  await visitor.close();
});

const SERVED = "http://127.0.0.1/lesson/";
const online = (video: string) => `import { cloneElement } from "react";
import { Video } from "@/blocks/video.tsx";
import lesson from "../../../test/fixture/lesson.tsx";

export default cloneElement(lesson, { intro: <Video title="·Swings" author="·Ada" ${video} /> });
`;
const SITES = {
  YouTube: {
    source: online('youtube="a1" from={60} to={90} captions="en"'),
    original: "https://www.youtube.com/watch?v=a1&t=60s",
    length: "0:30",
    player: "https://www.youtube.com/embed/a1",
    asks: { autoplay: "1", start: "60", end: "90", cc_load_policy: "1", cc_lang_pref: "en" },
  },
  Bilibili: {
    source: online('bilibili="BV1" part={2} from={3665} to={3765}'),
    original: "https://www.bilibili.com/video/BV1/?p=2&t=3665",
    length: "1:40",
    player: "https://player.bilibili.com/player.html",
    asks: { autoplay: "1", bvid: "BV1", p: "2", t: "3665", danmaku: "0" },
  },
};
type Site = keyof typeof SITES;
const bothSites: Site[] = ["YouTube", "Bilibili"];

/** Ten seconds go by with each message of this player. At 90 it waits for a command to pause. */
const PLAYER = `<p>Playing</p><script>
let time = 50, timer;
const tell = () => parent.postMessage(
  JSON.stringify({ event: "infoDelivery", info: { currentTime: time = Math.min(90, time + 10) } }), "*");
addEventListener("message", ({ data }) => {
  const { event, func } = JSON.parse(data);
  if (event === "listening") timer ??= setInterval(tell, 50);
  if (func !== "pauseVideo") return;
  clearInterval(timer);
  document.querySelector("p").textContent = "Paused at " + time;
});
</script>`;
const ONLINE = /^https:\/\/(?:www\.youtube|www\.bilibili|player\.bilibili)\.com\//;

/** Opens the page of a site's video over HTTP. Small pages take the place of the two sites. */
async function openOnline(visitor: ReturnType<(typeof shop)["visitor"]>, site: Site) {
  const file = await shop.written(site, SITES[site].source);
  const page = await visitor.open(file, { offline: false, viewport: { width: 1000, height: 720 } });
  const players: URL[] = [];
  await page.route(ONLINE, async (route) => {
    const url = new URL(route.request().url());
    if (route.request().resourceType() === "document") players.push(url);
    await route.fulfill({ contentType: "text/html", body: PLAYER });
  });
  await serve(page, file, SERVED);
  const play = page.getByRole("button", { name: "Play" });
  return {
    page,
    players,
    play,
    inPlayer: page
      .getByTitle("·Swings")
      .contentFrame()
      .getByText(/Playing|Paused/),
  };
}

test.for([
  ["YouTube", "Paused at 90", []],
  ["Bilibili", "Playing", ["Watch up to 1:02:45 · "]],
] as const)(
  "plays %s from the start of the excerpt (B84)",
  async ([site, end, hints], { expect }) => {
    const visitor = shop.visitor(ONLINE);
    const { page, players, play, inPlayer } = await openOnline(visitor, site);
    const hint = page.getByText(/Watch up to/);
    expect(await hint.allTextContents()).toEqual(hints);
    await play.click();
    await expect.poll(() => inPlayer.textContent()).toBe(end);
    expect(players.map(({ origin, pathname }) => origin + pathname)).toEqual([SITES[site].player]);
    expect(Object.fromEntries(players[0]!.searchParams)).toMatchObject(SITES[site].asks);
    expect(await hint.allTextContents()).toEqual(hints);
    expect(await page.getByRole("link", { name: `Open on ${site}` }).isVisible()).toBe(true);
    await visitor.close();
  },
);

test.for(["the computer is offline", "the site cannot be reached"] as const)(
  "says that there is no network and tries again when %s (B85)",
  async (reason, { expect }) => {
    const visitor = shop.visitor(/youtube|ERR_/);
    const { page, players, play, inPlayer } = await openOnline(visitor, "YouTube");
    const block = (route: Route) => route.abort();
    await page.route(ONLINE, block);
    if (reason === "the computer is offline") await page.context().setOffline(true);
    await play.click();
    await page.getByText("YouTube cannot be reached").waitFor();
    expect(players).toEqual([]);
    await page.getByRole("radio", { name: "·Two" }).click();
    await page.getByRole("button", { name: "¤This is my guess" }).click();
    await page.getByText("¤Noted: ·Two").waitFor();

    await page.context().setOffline(false);
    await page.unroute(ONLINE, block);
    await page.getByRole("button", { name: "Try again" }).click();
    await inPlayer.waitFor();
    expect(await page.getByText("YouTube cannot be reached").count()).toBe(0);
    await visitor.close();
  },
);

test.for(bothSites)(
  "asks nothing of %s before the person plays (B83)",
  async (site, { expect }) => {
    const visitor = shop.visitor();
    const { source, original, length } = SITES[site];
    const file = await shop.written(site, source);
    const viewport = { width: 390, height: 740 };
    const page = await visitor.open(file, { offline: false, viewport });
    await serve(page, file, SERVED);
    const video = page.getByRole("group", { name: "·Swings" });
    await video.getByRole("button", { name: "Play" }).waitFor();
    for (const text of ["·Swings", "·Ada", length, `plays from ${site} and needs a network`])
      await video.getByText(text).first().waitFor({ state: "visible" });
    const link = video.getByRole("link", { name: `Open on ${site}` });
    expect(await link.getAttribute("href")).toBe(original);
    expect(await page.getByTitle("·Swings").count()).toBe(0);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(wide).toBeLessThanOrEqual(0);
    await visitor.close();
  },
);

test("shows only a link for YouTube on disk (B86)", async ({ expect }) => {
  const visitor = shop.visitor();
  const { source, original } = SITES.YouTube;
  const page = await visitor.open(await shop.written("YouTube", source), { offline: false });
  const link = page.getByRole("link", { name: "Open on YouTube" });
  await link.waitFor();
  for (const text of ["·Swings", "·Ada", "0:30", "needs a network", "Watch up to 1:30"])
    expect(await page.getByText(text).first().isVisible()).toBe(true);
  expect(await link.getAttribute("href")).toBe(original);
  expect(await link.getAttribute("target")).toBe("_blank");
  for (const name of ["Play", "Full screen"])
    expect(await page.getByRole("button", { name, exact: true }).count()).toBe(0);
  expect(await page.getByTitle("·Swings").count()).toBe(0);
  await visitor.close();
});

test("plays Bilibili on disk (B84)", async ({ expect }) => {
  const visitor = shop.visitor(ONLINE);
  const file = await shop.written("Bilibili", SITES.Bilibili.source);
  const page = await visitor.open(file, { offline: false });
  await page.route(ONLINE, (route) => route.fulfill({ contentType: "text/html", body: PLAYER }));
  await page.getByRole("button", { name: "Play" }).click();
  const player = page.getByTitle("·Swings").contentFrame();
  await expect.poll(() => player.getByText("Playing").count()).toBe(1);
  await visitor.close();
});

test("goes on in full screen with nothing over the player", async ({ expect }) => {
  const visitor = shop.visitor(ONLINE);
  const { page, players, play, inPlayer } = await openOnline(visitor, "Bilibili");
  await play.click();
  await inPlayer.waitFor();
  const player = page.getByTitle("·Swings");
  const uncovered = () =>
    player.evaluate((frame) => {
      const { left, top, width, height } = frame.getBoundingClientRect();
      const places = [0.03, 0.5, 0.97];
      return places.every((x) =>
        places.every(
          (y) => document.elementFromPoint(left + width * x, top + height * y) === frame,
        ),
      );
    });
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await page.getByRole("button", { name: "Leave full screen" }).waitFor();
  expect((await player.boundingBox())!.height).toBeGreaterThan(550);
  expect(await uncovered()).toBe(true);
  await page.getByText("Watch up to 1:02:45").waitFor({ state: "visible" });

  await page.getByRole("button", { name: "Leave full screen" }).click();
  await page.getByRole("button", { name: "Full screen", exact: true }).waitFor();
  expect(await inPlayer.textContent()).toBe("Playing");
  expect(players).toHaveLength(1);
  await visitor.close();
});
