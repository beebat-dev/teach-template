import { afterAll, beforeAll, expect, test } from "vitest";
import { FIXTURE, workshop } from "./pages.ts";

let shop: Awaited<ReturnType<typeof workshop>>;

beforeAll(async () => {
  shop = await workshop();
});

afterAll(() => shop?.close());

test.for([
  ["zh-CN", "跳过这一步"],
  ["fr", "Skip this step"],
] as const)(
  "shows a label that lesson.json lacks in Chinese or English: %s (B79)",
  async ([language, skip]) => {
    const { skip: _, ...labels } = FIXTURE.labels;
    const source = 'export { default } from "../../../test/fixture/lesson.tsx";\n';
    const visitor = shop.visitor();
    const page = await visitor.open(await shop.written(language, source, { language, labels }));
    await page.getByRole("button", { name: skip, exact: true }).waitFor();
    expect(await page.getByRole("button", { name: "¤This is my guess" }).count()).toBe(1);
    await visitor.close();
  },
);
