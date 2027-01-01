import { useEffect, useState } from "react";
import type { Database } from "sql.js";
import init from "sql.js/dist/sql-wasm-inline.js";

export const ROWS = 200_000;

let opened: Promise<Database> | undefined;

/** 200,000 people in no order of their names. `lucky` is a number from 0 to 200,002, each once. */
export const TABLE = `
    create table people(id integer primary key, name text, city text, age int, lucky int, note text);
    with recursive counter(i) as (
      select 1 union all select i + 1 from counter where i < ${ROWS}
    )
    insert into people
    select i, printf('u%06d', (i * 7919) % 200003),
      case when i % 10 < 5 then '北京' when i % 10 < 8 then '上海' else '成都' end,
      18 + i % 60, (i * 7919) % 200003, hex(zeroblob(28))
    from counter;
    create index by_lucky on people(lucky);
  `;

async function open() {
  const sql = await init();
  const database = new sql.Database();
  database.run(TABLE);
  return database;
}

export function useDatabase() {
  const [database, setDatabase] = useState<Database>();
  useEffect(() => {
    opened ??= open();
    void opened.then(setDatabase);
  }, []);
  return database;
}

/** The middle one of some runs, in milliseconds. */
export function time(database: Database, query: string, runs = 5) {
  const times = Array.from({ length: runs }, () => {
    const start = performance.now();
    database.exec(query);
    return performance.now() - start;
  });
  return times.toSorted((a, b) => a - b)[runs >> 1]!;
}

/** For a query that is faster than the clock can tell: many runs together. */
export function timeOfOne(database: Database, query: string, runs = 100) {
  const start = performance.now();
  for (let run = 0; run < runs; run++) database.exec(query);
  return (performance.now() - start) / runs;
}

export const planOf = (database: Database, query: string) =>
  (database.exec(`explain query plan ${query}`)[0]?.values ?? [])
    .map((row) => String(row[3]))
    .join("; ");

export const inMs = (value: number) =>
  `${value < 0.1 ? value.toFixed(3) : value < 10 ? value.toFixed(2) : value.toFixed(0)} 毫秒`;
