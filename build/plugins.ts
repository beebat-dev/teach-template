import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { build, type Plugin as EsbuildPlugin } from "esbuild";
import subsetFont from "subset-font";
import type { Plugin } from "vite";

const root = join(import.meta.dirname, "..");
const WORKER = "worker-source:";
/** Stands in the style sheet until the characters of the whole page are known. */
const KAI_FONT = "LESSONKAIFONT";

/** MicroPython imports these two for Node, and a worker in a lesson cannot load them. */
const MICROPYTHON_NODE = 'const path=await(import("path")),url=await(import("url")),';

const micropython: EsbuildPlugin = {
  name: "micropython",
  setup(bundle) {
    bundle.onLoad({ filter: /micropython\.mjs$/ }, async ({ path }) => {
      const source = await readFile(path, "utf8");
      if (!source.includes(MICROPYTHON_NODE)) {
        throw new Error("MicroPython changed: its imports of Node modules were not found.");
      }
      return { contents: source.replace(MICROPYTHON_NODE, "const path={},url={},"), loader: "js" };
    });
  },
};

/** A page on disk cannot load a worker from a file, so each worker becomes one plain script in it. */
const workers: Plugin = {
  name: "lesson-workers",
  resolveId: (id) => (id.startsWith(WORKER) ? `\0${id}` : null),
  async load(id) {
    if (!id.startsWith(`\0${WORKER}`)) return null;
    const name = id.slice(WORKER.length + 1);
    const { outputFiles } = await build({
      entryPoints: [join(root, "src/run", `${name}.worker.ts`)],
      bundle: true,
      write: false,
      format: "iife",
      platform: "browser",
      target: "esnext",
      minify: true,
      charset: "ascii",
      loader: { ".wasm": "binary" },
      define: { "import.meta.url": "self.location.href" },
      external: ["fs", "path", "crypto", "module", "url", "node:*"],
      plugins: [micropython],
      logLevel: "error",
    });
    return `export default ${JSON.stringify(`${outputFiles[0]?.text}\n//# sourceURL=${name}`)}`;
  },
};

const KAI = "kai-font.css";
const KAI_FILES = join(root, "node_modules/@fontsource/lxgw-wenkai");

/** Fails for a character that the font has no picture of. */
async function kaiFont(used: Map<string, string>) {
  const characters = [...used.keys()];
  const css = await readFile(join(KAI_FILES, "extra-400.css"), "utf8");
  const ranges = [...css.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)].map(
    ([, from = "", to = from]) => ({
      from: Number.parseInt(from, 16),
      to: Number.parseInt(to, 16),
    }),
  );
  const missing = characters.filter((character) => {
    const code = character.codePointAt(0) ?? 0;
    return !ranges.some(({ from, to }) => code >= from && code <= to);
  });
  if (missing.length) {
    const files = [...new Set(missing.map((character) => used.get(character)))];
    throw new Error(
      `The Kai font has no ${missing.join(" ")}, used in kai\`\` in ${files.join(", ")}`,
    );
  }
  const font = await readFile(join(KAI_FILES, "files/lxgw-wenkai-extra-400-normal.woff2"));
  const subset = await subsetFont(font, characters.join(""), { targetFormat: "woff2" });
  return subset.toString("base64");
}

/** Collects the characters of every kai`...` in the page and embeds the font with only these. */
function kai() {
  /** Each character with the file that uses it. */
  const characters = new Map<string, string>();
  const collect: Plugin = {
    name: "lesson-kai-characters",
    enforce: "pre",
    resolveId: (id) => (id === KAI ? `\0${KAI}` : null),
    load: (id) =>
      id === `\0${KAI}`
        ? `/*! LXGW WenKai, SIL Open Font License 1.1, https://github.com/lxgw/LxgwWenKai */
@font-face{font-family:"Lesson Kai";src:url(data:font/woff2;base64,${KAI_FONT}) format("woff2")}`
        : null,
    transform(code, id) {
      if (!/\.tsx?$/.test(id)) return;
      for (const [, text = ""] of code.matchAll(/(?<![\w-])kai`([^`]*)`/g)) {
        if (text.includes("${")) throw new Error(`Write the whole text into kai\`\`: ${text}`);
        for (const character of text.replaceAll(/\s/g, "")) characters.set(character, basename(id));
      }
    },
  };
  // Runs after Vite wrote the style sheet and before it goes into the page.
  const embed: Plugin = {
    name: "lesson-kai-font",
    enforce: "post",
    async generateBundle(_, files) {
      let font: string | undefined;
      for (const file of Object.values(files)) {
        if (file.type !== "asset" || typeof file.source !== "string") continue;
        if (!file.source.includes(KAI_FONT)) continue;
        font ??= await kaiFont(characters);
        file.source = file.source.replace(KAI_FONT, font);
      }
    },
  };
  return [collect, embed];
}

/** KaTeX names each font in three formats, and every browser of today reads the first. */
const katexFonts: Plugin = {
  name: "lesson-katex-fonts",
  enforce: "pre",
  transform: (code, id) =>
    /katex.*\.css$/.test(id)
      ? code.replaceAll(/,\s*url\([^)]*\.(?:woff|ttf)\)\s*format\("[^"]*"\)/g, "")
      : null,
};

const MEDIA = /\.(?:mp4|webm|mov|mp3|wav|m4a|ogg|flac|aac|opus)$/i;
const PICTURES = /\.(?:a?png|jpe?g|jfif|pjp(?:eg)?|gif|webp|avif|svg|bmp|ico|cur|jxl)$/i;
const LARGE_PICTURE = 1_000_000;

/**
 * Keeps videos, sounds and large pictures out of the page. The page gets their address in
 * `folder`, and `add` gets the path of the file with the name that it has there.
 */
export const filesBeside = (folder: string, add: (name: string, path: string) => void): Plugin => ({
  name: "lesson-files",
  enforce: "pre",
  async load(id) {
    if (!MEDIA.test(id) && !PICTURES.test(id)) return null;
    if (!MEDIA.test(id) && (await stat(id)).size <= LARGE_PICTURE) return null;
    const type = extname(id);
    // The hash keeps files of one name apart and tells teach which files are its own.
    const hash = createHash("sha256");
    // In parts, because Node cannot hold a file of more than 2 GiB.
    for await (const part of createReadStream(id)) hash.update(part as Buffer);
    const name = `${basename(id, type)}-${hash.digest("hex").slice(0, 16)}${type}`;
    add(name, id);
    const address = [...folder.split("/"), name].map(encodeURIComponent).join("/");
    return `export default ${JSON.stringify(address)}`;
  },
});

export const pagePlugins = () => [workers, ...kai(), katexFonts];
