/** What code printed or a query returned. */
export type Output = {
  lines?: string[];
  tables?: { columns: string[]; rows: string[][] }[];
};

export type Outcome = Output | { error: string } | { stopped: true };

export type ToWorker = { setup: string } | { code: string };
export type FromWorker = { ready: true } | Output | { error: string };

/** More than this is not shown, so an endless print cannot fill the memory. */
export const MOST_LINES = 500;
