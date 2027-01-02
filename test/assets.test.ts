import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

const SOURCE = `import { cloneElement } from "react";
import clip from "../../../examples/libraries/clip.webm";
import tone from "./tone.wav";
import first from "./one/photo.svg";
import second from "./two/photo.svg";
import small from "./small.svg";
import lesson from "../../../test/fixture/lesson.tsx";

export default cloneElement(lesson, {
  intro: (
    <>
      <video src={clip} aria-label="Clip" />
      <audio src={tone} aria-label="Tone" />
      <img src={first} alt="First" />
      <img src={second} alt="Second" />
      <img src={small} alt="Small" />
    </>
  ),
});
`;

const svg = (color: string, bytes: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${color}"/><!--${"x".repeat(bytes)}--></svg>`;

/** A tenth of a second of silence. */
function silence() {
  const samples = 800;
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
}

const FILES = {
  "tone.wav": silence(),
  "one/photo.svg": svg("red", 1_000_000),
  "two/photo.svg": svg("blue", 1_000_000),
  "small.svg": svg("green", 10),
};

test("writes videos, sound and large pictures beside the page (B88)", async ({ expect }) => {
  const file = await shop.written("beside", SOURCE, { assets: true }, FILES);
  const names = readdirSync(join(dirname(file), "assets", "halves")).toSorted();
  expect(names.map((name) => name.replace(/-[0-9a-f]{16}\./, "."))).toEqual([
    "clip.webm",
    "photo.svg",
    "photo.svg",
    "tone.wav",
  ]);
  expect(readFileSync(file, "utf8")).toContain("data:image/svg+xml");
  expect(statSync(file).size).toBeLessThan(1_000_000);

  const visitor = shop.visitor();
  const page = await visitor.open(file);
  for (const name of ["First", "Second", "Small"]) {
    await expect
      .poll(() => page.getByAltText(name).evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(40);
  }
  for (const name of ["Clip", "Tone"]) {
    await expect
      .poll(() => page.getByLabel(name).evaluate((media: HTMLMediaElement) => media.duration))
      .toBeGreaterThan(0);
  }
  await visitor.close();
});

test("names a file that is missing (B88)", async ({ expect }) => {
  const file = await shop.written("missing", SOURCE, { assets: true }, FILES);
  const assets = join(dirname(file), "assets", "halves");
  const gone = readdirSync(assets).filter((name) => /^(?:clip|tone)/.test(name));
  for (const name of gone) rmSync(join(assets, name));

  const visitor = shop.visitor(/ERR_FILE_NOT_FOUND/);
  const page = await visitor.open(file);
  for (const name of gone)
    await page.getByText(`assets/halves/${name}`).waitFor({ state: "visible" });
  expect(await page.getByText(/photo-/).count()).toBe(0);

  await page.getByRole("radio", { name: "·Two" }).click();
  await page.getByRole("button", { name: "¤This is my guess" }).click();
  await page.getByText("¤Noted: ·Two").waitFor();
  await page.getByText(`assets/halves/${gone[0]}`).waitFor({ state: "visible" });
  await visitor.close();
});

test("keeps every file in the page without the field", async ({ expect }) => {
  const file = await shop.written("inside", SOURCE, {}, FILES);
  expect(readdirSync(dirname(file))).toEqual(["inside.html"]);

  const visitor = shop.visitor();
  const page = await visitor.open(file);
  await expect
    .poll(() => page.getByLabel("Clip").evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBe(160);
  await visitor.close();
});
