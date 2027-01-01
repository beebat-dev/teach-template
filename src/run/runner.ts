import type { Extension } from "@codemirror/state";
import type { FromWorker, Outcome, ToWorker } from "./protocol.ts";

export type Language = {
  name: string;
  /** The script of its worker. */
  worker: string;
  /** What CodeMirror needs for its colors. */
  editor: Extension;
  /** Whether the next run still sees what the last one changed, such as the rows of a table. */
  keeps: boolean;
};

export const SECONDS = 10;

/** Runs typed code in a worker of its own, which cannot see the page and can be ended. */
export class Runner {
  #language: Language;
  #setup: string;
  #worker?: Worker;

  constructor(language: Language, setup = "") {
    this.#language = language;
    this.#setup = setup;
  }

  /** `onStart` is called when the code itself starts, after the language was loaded. */
  async run(code: string, onStart: () => void): Promise<Outcome> {
    if (!this.#worker) {
      const worker = this.#start();
      const loaded = await this.#ask(worker, { setup: this.#setup });
      if ("error" in loaded) {
        this.end();
        return loaded;
      }
    }
    const worker = this.#worker!;
    onStart();
    let timer = 0;
    const stopped = new Promise<Outcome>((resolve) => {
      timer = window.setTimeout(() => {
        this.end();
        resolve({ stopped: true });
      }, SECONDS * 1000);
    });
    const outcome = await Promise.race([this.#ask(worker, { code }), stopped]);
    clearTimeout(timer);
    if (!this.#language.keeps) this.end();
    return outcome;
  }

  end() {
    this.#worker?.terminate();
    this.#worker = undefined;
  }

  #start() {
    // From a data address the worker belongs to no site. So it cannot see what the lesson saved,
    // learn the address of the helper or submit a result to it.
    this.#worker = new Worker(`data:text/javascript;base64,${btoa(this.#language.worker)}`);
    return this.#worker;
  }

  #ask(worker: Worker, message: ToWorker) {
    return new Promise<Exclude<Outcome, { stopped: true }>>((resolve) => {
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) =>
        resolve("ready" in data ? {} : data);
      worker.onerror = (event) => resolve({ error: event.message });
      worker.postMessage(message);
    });
  }
}
