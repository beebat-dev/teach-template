import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { serve, workshop } from "./pages.ts";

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
import scan from "./scan.bmp";
import lesson from "../../../test/fixture/lesson.tsx";

export default cloneElement(lesson, {
  intro: (
    <>
      <video src={clip} aria-label="Clip" />
      <audio src={tone} aria-label="Tone" />
      <img src={first} alt="First" />
      <img src={second} alt="Second" />
      <img src={small} alt="Small" />
      <img src={scan} alt="Scan" />
    </>
  ),
});
`;

const svg = (color: string, bytes: number) => {
  const start = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${color}"/><!--`;
  const end = "--></svg>";
  return start + "x".repeat(bytes - start.length - end.length) + end;
};

/** A black picture, 40 pixels wide, that is larger than 1 MB. */
function bitmap() {
  const [width, height, start] = [40, 9000, 54];
  const size = start + width * 3 * height;
  const bmp = Buffer.alloc(size);
  bmp.write("BM", 0);
  bmp.writeUInt32LE(size, 2);
  bmp.writeUInt32LE(start, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  return bmp;
}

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
  "one/photo.svg": svg("red", 1_000_001),
  "two/photo.svg": svg("blue", 1_000_001),
  "small.svg": svg("green", 1_000_000),
  "scan.bmp": bitmap(),
};

test("writes videos, sound and large pictures beside the page (B88)", async ({ expect }) => {
  const file = await shop.written("beside", SOURCE, { assets: true }, FILES);
  const names = readdirSync(join(dirname(file), "assets", "halves")).toSorted();
  expect(names.map((name) => name.replace(/-[0-9a-f]{16}\./, "."))).toEqual([
    "clip.webm",
    "photo.svg",
    "photo.svg",
    "scan.bmp",
    "tone.wav",
  ]);
  expect(readFileSync(file, "utf8")).toContain("data:image/svg+xml");
  // The small picture is in it and none of the large ones.
  expect(statSync(file).size).toBeLessThan(2_500_000);

  const visitor = shop.visitor();
  const page = await visitor.open(file);
  for (const name of ["First", "Second", "Small", "Scan"]) {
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

const globe = (scene: string) => `import { cloneElement, useState } from "react";
import { useLoader } from "@react-three/fiber";
import { TextureLoader } from "three";
import { Scene } from "@/blocks/scene.tsx";
import photo from "./one/photo.svg";
import lesson from "../../../test/fixture/lesson.tsx";

function Ball({ seen }: { seen: (width: number) => void }) {
  const map = useLoader(TextureLoader, photo);
  return (
    <mesh onUpdate={() => seen((map.image as HTMLImageElement).width)}>
      <sphereGeometry />
      <meshBasicMaterial map={map} />
    </mesh>
  );
}
function Globe() {
  const [width, seen] = useState(0);
  return (
    <>
      <Scene label="Globe"><Ball seen={seen} /></Scene>
      <p>The texture is {width} wide</p>
    </>
  );
}
export default cloneElement(lesson, { intro: ${scene} });
`;
const WRAPPED = `import { ReadsFiles } from "@/blocks/reads-files.tsx";
${globe("<ReadsFiles files={[photo]}><Globe /></ReadsFiles>")}`;
const ASK_TEACH = "Ask teach to open this lesson";

test("shows a part that reads a large file only when the page is served (B38)", async ({
  expect,
}) => {
  const visitor = shop.visitor();
  const file = await shop.written("globe", WRAPPED, { assets: true }, FILES);
  const page = await visitor.open(file);
  await page.getByText(ASK_TEACH).waitFor();
  expect(await page.getByRole("group", { name: "Globe" }).count()).toBe(0);
  await page.getByRole("radio", { name: "·Two" }).waitFor();

  await serve(page, file, "http://127.0.0.1/lesson/");
  await page.getByText("The texture is 40 wide").waitFor();
  expect(await page.getByText(ASK_TEACH).count()).toBe(0);
  await visitor.close();
});

test("shows a part that reads a file from disk when the file is in the page", async () => {
  const visitor = shop.visitor();
  const page = await visitor.open(await shop.written("globe-inside", WRAPPED, {}, FILES));
  await page.getByText("The texture is 40 wide").waitFor();
  await visitor.close();
});

test("keeps the rest of the lesson when a scene fails", async () => {
  const visitor = shop.visitor(/CORS|ERR_FAILED|Could not load/);
  const page = await visitor.open(
    await shop.written("bare", globe("<Globe />"), { assets: true }, FILES),
  );
  await page.getByText(ASK_TEACH).waitFor();
  await page.getByRole("radio", { name: "·Two" }).waitFor();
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
