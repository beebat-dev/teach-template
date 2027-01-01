import type { FromWorker, Output, ToWorker } from "./protocol.ts";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Answers the page. `load` prepares the language and returns how to run a piece of code.
 */
export function serve(load: () => Promise<(code: string) => Output | Promise<Output>>) {
  const answer = (message: FromWorker) => self.postMessage(message);
  let run: (code: string) => Output | Promise<Output>;
  self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
    try {
      if ("code" in data) return answer(await run(data.code));
      run = await load();
      if (data.setup) await run(data.setup);
      answer({ ready: true });
    } catch (error) {
      answer({ error: messageOf(error) });
    }
  };
}
