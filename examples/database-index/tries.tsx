import { useState } from "react";
import { cn } from "cn";
import { CodeRunner } from "@/blocks/code-runner.tsx";
import { sql } from "@/run/sql.ts";
import { Feedback, useAttempt, useKept } from "@/lesson/index.ts";
import { Button } from "@/ui/button.tsx";
import { Choices } from "@/ui/choices.tsx";
import { Slider } from "@/ui/slider.tsx";
import { inMs, planOf, ROWS, TABLE, time, timeOfOne, useDatabase } from "./database.ts";
import { Crowd, inGroups, Track } from "./pictures.tsx";

const PEOPLE = 1_000_000;
const someone = () => 1 + Math.floor(Math.random() * PEOPLE);

type Hunting = {
  goal: number;
  first: number;
  last: number;
  kept: { from: number; to: number };
  looks: { place: number; said: string }[];
  found: boolean;
};

const startHunt = (): Hunting => ({
  goal: someone(),
  first: 1,
  last: PEOPLE,
  kept: { from: 0, to: 1 },
  looks: [],
  found: false,
});

export function Hunt() {
  const { finish } = useAttempt();
  const [hunt, setHunt] = useKept("hunt", startHunt());
  const { goal, first, last, kept, looks, found } = hunt;
  const left = last - first + 1;

  const look = (place: number) => {
    if (found) return;
    const at = (place - first) / left;
    const after = (place - first + 1) / left;
    const seen = (said: string) => [...looks, { place, said }];
    if (place === goal) {
      const here = { first: place, last: place, kept: { from: at, to: after } };
      setHunt({ goal, ...here, looks: seen("就是这里"), found: true });
      finish();
    } else if (goal < place) {
      const before = { last: place - 1, kept: { from: 0, to: at } };
      setHunt({ ...hunt, ...before, looks: seen("在这前面") });
    } else {
      const behind = { first: place + 1, kept: { from: after, to: 1 } };
      setHunt({ ...hunt, ...behind, looks: seen("在这后面") });
    }
  };

  return (
    <>
      <h3 className="text-lg">
        小林就在这 {inGroups(PEOPLE)} 人里，大家按姓名排好了队。点任意位置，问问站在那里的人。
      </h3>
      <Crowd
        left={left}
        round={looks.length}
        kept={kept}
        found={found}
        onLook={(place) => look(Math.min(last, first + Math.floor(place * left)))}
      />
      <div aria-hidden className="relative h-3 rounded-full bg-muted">
        <div
          className="absolute h-3 min-w-1 rounded-full bg-info transition-all"
          style={{ left: `${((first - 1) / PEOPLE) * 100}%`, width: `${(left / PEOPLE) * 100}%` }}
        />
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">细条是整个队伍，蓝色是还没排除的部分。</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={found} onClick={() => look(Math.floor((first + last) / 2))}>
          问正中间的人
        </Button>
        <Button variant="outline" onClick={() => setHunt(startHunt())}>
          换个人重来
        </Button>
        <b className="tabular-nums">问了 {looks.length} 次</b>
      </div>
      {looks.length > 0 && (
        <ol aria-label="问过的位置" className="flex flex-wrap gap-2 text-sm tabular-nums">
          {looks.slice(-6).map(({ place, said }) => (
            <li key={place} className="rounded-lg bg-secondary px-2.5 py-0.5">
              第 {inGroups(place)} 位：{said}
            </li>
          ))}
        </ol>
      )}
      {found && (
        <Feedback mood="happy" title={`你问了 ${looks.length} 次。`}>
          {looks.length > 20 && "换个人再来一次，每次都问正中间的人，看看会不会更快。"}
        </Feedback>
      )}
    </>
  );
}

export function LongerList() {
  const [power, setPower] = useState(6);
  const people = Math.round(10 ** power);
  const looks = Math.ceil(Math.log2(people + 1));
  return (
    <>
      <Slider
        aria-label="队伍里的人数"
        min={1}
        max={9}
        step={0.1}
        value={power}
        text={(value) => `${inGroups(Math.round(10 ** value))} 人`}
        onValueChange={setPower}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="text-3xl font-extrabold tabular-nums">{inGroups(people)}</div>
          <div className="text-sm text-muted-foreground">队伍里的人数，也是挨个问最多要问几次</div>
        </div>
        <div>
          <div className="text-3xl font-extrabold text-info-ink tabular-nums">{looks}</div>
          <div className="text-sm text-muted-foreground">每次问正中间的人，最多问几次</div>
        </div>
      </div>
      <div aria-hidden className="flex min-h-7 flex-wrap gap-1.5">
        {Array.from({ length: looks }, (_, index) => (
          <span key={index} className="h-7 w-4 rounded-md bg-info" />
        ))}
      </div>
    </>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-2xl bg-secondary p-4 text-[15px] leading-relaxed">
      <code>{children}</code>
    </pre>
  );
}

function Bar({
  name,
  value,
  most,
  slow,
}: {
  name: string;
  value: number;
  most: number;
  slow?: boolean;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-sm font-bold">
        <span>{name}</span>
        <span className="tabular-nums">{inMs(value)}</span>
      </div>
      <div className="h-6 rounded-full bg-muted">
        <div
          className={cn(
            "h-6 min-w-1.5 rounded-full transition-[width] duration-700",
            slow ? "bg-chart-2" : "bg-info",
          )}
          style={{ width: `${(value / most) * 100}%` }}
        />
      </div>
    </div>
  );
}

const FIND = "select * from people where name = 'u123456'";

const rowOf = (lucky: number) => {
  let row = 1;
  while ((row * 7919) % 200_003 !== lucky) row++;
  return row;
};
const CELL = Math.floor((rowOf(123_456) - 1) / 1000);

type Run = { ms: number; plan: string };

export function Race() {
  const database = useDatabase();
  const { finish } = useAttempt();
  const [without, setWithout] = useKept<Run | null>("without", null);
  const [withIndex, setWithIndex] = useKept<Run | null>("with", null);

  const runWithout = () => {
    database!.run("drop index if exists by_name");
    setWithIndex(null);
    setWithout({ ms: time(database!, FIND), plan: planOf(database!, FIND) });
  };
  const runWith = () => {
    database!.run("create index if not exists by_name on people(name)");
    setWithIndex({ ms: timeOfOne(database!, FIND), plan: planOf(database!, FIND) });
    finish();
  };

  return (
    <>
      <h3 className="text-lg">
        这个网页里有一个真的数据库，存了 {inGroups(ROWS)} 个人，姓名没有排序。
      </h3>
      <Code>{FIND}</Code>
      <Track mode={withIndex ? "seek" : without ? "scan" : undefined} at={CELL} />
      <p className="-mt-1 text-sm text-muted-foreground">
        每格是 1000 人，绿框里有要找的人。动画放慢了很多，跳的路线是示意，下面是真实用时。
      </p>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!database} onClick={runWithout}>
          1. 直接查
        </Button>
        <Button variant="outline" disabled={!database || !without} onClick={runWith}>
          2. 给姓名建索引，再查
        </Button>
      </div>
      {without && <Bar name="没有索引" value={without.ms} most={without.ms} slow />}
      {without && withIndex && <Bar name="有索引" value={withIndex.ms} most={without.ms} />}
      {without && (
        <p className="text-sm text-muted-foreground">
          数据库说它的做法：
          <code className="font-bold text-foreground">{(withIndex ?? without).plan}</code>。
          {withIndex ? "SEARCH 是按索引找。" : "SCAN 是从头看到尾。"}
        </p>
      )}
      {without && withIndex && (
        <Feedback
          mood="happy"
          title={`在你的电脑上，快了大约 ${inGroups(Math.round(without.ms / withIndex.ms))} 倍。`}
        />
      )}
    </>
  );
}

export function PriceOfWriting() {
  const database = useDatabase();
  const [times, setTimes] = useState<{ withIndexes: number; without: number }>();

  const insert = () => {
    const start = performance.now();
    database!.run(`
      begin;
      insert into people(name, city, age, lucky, note)
      select name || 'z', city, age, lucky, note from people limit 20000;
      rollback;
    `);
    return performance.now() - start;
  };
  const compare = () => {
    database!.run(`
      create index if not exists by_name on people(name);
      create index if not exists by_city on people(city, age);
      create index if not exists by_lucky on people(lucky);
    `);
    insert();
    const withIndexes = insert();
    database!.run("drop index by_name; drop index by_city; drop index by_lucky;");
    insert();
    const without = insert();
    database!.run("create index by_name on people(name); create index by_lucky on people(lucky);");
    setTimes({ withIndexes, without });
  };

  return (
    <>
      <p>往表里加 2 万个人，有 3 个索引时要多久？没有索引时呢？</p>
      <Button disabled={!database} onClick={compare}>
        各加一次，比一比
      </Button>
      {times && (
        <>
          <Bar
            name="有 3 个索引"
            value={times.withIndexes}
            most={Math.max(times.withIndexes, times.without)}
            slow
          />
          <Bar
            name="没有索引"
            value={times.without}
            most={Math.max(times.withIndexes, times.without)}
          />
          <p>
            有索引时，用的时间是没有索引的 {(times.withIndexes / times.without).toFixed(1)} 倍。
          </p>
        </>
      )}
    </>
  );
}

const SHARES = [0.1, 1, 5, 10, 20, 30, 50, 80, 100];
const ENOUGH = 4;
const WAYS = [
  { name: "走索引", color: "--chart-1" },
  { name: "从头看到尾", color: "--chart-2" },
] as const;

/** The times with the index and without it, by the position in SHARES. */
type Times = Record<number, [number, number]>;

function CrossChart({ times, at }: { times: Times; at: number }) {
  const least = 0.03;
  const most = Math.max(20, ...Object.values(times).flat());
  const x = (share: number) => 50 + share * 66;
  const y = (ms: number) =>
    210 - (Math.log(Math.max(ms, least) / least) / Math.log(most / least)) * 185;
  const done = Object.keys(times).map(Number);
  return (
    <svg
      viewBox="0 0 620 250"
      role="img"
      aria-label={`用时图。${done
        .map((share) => {
          const [index, scan] = times[share]!;
          return `取 ${SHARES[share]}%：走索引 ${inMs(index)}，从头看 ${inMs(scan)}`;
        })
        .join("；")}`}
      className="w-full"
    >
      <line x1="30" x2="600" y1="210" y2="210" stroke="var(--border)" strokeWidth="2" />
      {SHARES.map((share, index) => (
        <text
          key={share}
          x={x(index)}
          y="234"
          textAnchor="middle"
          fontSize="14"
          fontWeight={index === at ? 800 : 500}
          fill={index === at ? "var(--info-ink)" : "var(--muted-foreground)"}
        >
          {share}%
        </text>
      ))}
      {WAYS.map(({ name, color }, way) => (
        <g key={name} stroke={`var(${color})`} fill={`var(${color})`}>
          <polyline
            points={done.map((share) => `${x(share)},${y(times[share]![way]!)}`).join(" ")}
            fill="none"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {done.map((share) => (
            <circle
              key={share}
              cx={x(share)}
              cy={y(times[share]![way]!)}
              r="7"
              stroke="var(--card)"
              strokeWidth="2"
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function WhereTheyCross() {
  const database = useDatabase();
  const { finish } = useAttempt();
  const [at, setAt] = useState(0);
  const [times, setTimes] = useKept<Times>("times", {});
  const now = times[at];
  const done = Object.keys(times).map(Number);
  const cross = done.find((share) => times[share]![0] > times[share]![1]);

  const measure = (share: number): [number, number] => {
    const most = Math.round((200_003 * SHARES[share]!) / 100);
    const query = (way: string) =>
      `select sum(length(note)) from people ${way} where lucky < ${most}`;
    return [
      time(database!, query("indexed by by_lucky"), 3),
      time(database!, query("not indexed"), 3),
    ];
  };
  const add = (shares: number[]) => {
    const all = { ...times };
    for (const share of shares) all[share] ??= measure(share);
    setTimes(all);
    if (Object.keys(all).length >= ENOUGH) finish();
  };

  return (
    <>
      <h3 className="text-lg">选一个比例，让两种做法比赛。多试几个，找到两条线交叉的地方。</h3>
      <div className="text-3xl font-extrabold tabular-nums">取出 {SHARES[at]}% 的人</div>
      <Slider
        aria-label="取出的比例"
        min={0}
        max={SHARES.length - 1}
        step={1}
        value={at}
        text={(value) => `${SHARES[value]}%`}
        onValueChange={setAt}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!database || !!now} onClick={() => add([at])}>
          比一次
        </Button>
        <Button variant="outline" disabled={!database} onClick={() => add([...SHARES.keys()])}>
          全部比完
        </Button>
        {now && (
          <b>
            {now[0] < now[1]
              ? "这次索引更快"
              : `这次索引要用 ${(now[0] / now[1]).toFixed(1)} 倍的时间`}
          </b>
        )}
      </div>
      <CrossChart times={times} at={at} />
      <div className="flex flex-wrap gap-4 text-sm font-bold">
        {WAYS.map(({ name, color }) => (
          <span key={name} className="flex items-center gap-2">
            <i className="size-3 rounded-full" style={{ background: `var(${color})` }} />
            {name}
          </span>
        ))}
        <span className="font-medium text-muted-foreground">越高越慢，每高一截都慢好几倍</span>
      </div>
      {cross !== undefined && done.length >= ENOUGH && (
        <Feedback
          mood="happy"
          title={`在你的电脑上，取到 ${SHARES[cross]}% 时，走索引已经更慢了。`}
        />
      )}
    </>
  );
}

const SURNAMES = ["陈", "李", "王", "张"] as const;
const NAMES = ["芳", "静", "磊", "敏", "伟", "洋"] as const;
const BOOK = SURNAMES.flatMap((surname) => NAMES.map((name) => ({ surname, name })));

export function PhoneBook() {
  const { finish } = useAttempt();
  const [surname, setSurname] = useState<(typeof SURNAMES)[number]>();
  const [name, setName] = useState<(typeof NAMES)[number]>();
  const [tried, setTried] = useKept("tried", { surname: false, name: false });

  const choose = (nextSurname: typeof surname, nextName: typeof name) => {
    setSurname(nextSurname);
    setName(nextName);
    const now = {
      surname: tried.surname || (!!nextSurname && !nextName),
      name: tried.name || (!nextSurname && !!nextName),
    };
    setTried(now);
    if (now.surname && now.name) finish();
  };

  const chosen = surname !== undefined || name !== undefined;
  const hits = BOOK.map(
    (entry) => chosen && (!surname || entry.surname === surname) && (!name || entry.name === name),
  );
  const groups = hits.filter((hit, index) => hit && !hits[index - 1]).length;
  return (
    <>
      <h3 className="text-lg">
        这本电话簿先按姓、再按名排好。选姓、选名，看要找的人在哪里。再点一次就取消。
      </h3>
      <Choices
        name="姓"
        options={SURNAMES}
        chosen={surname}
        onChoose={(option) => choose(option === surname ? undefined : option, name)}
      />
      <Choices
        name="名"
        options={NAMES}
        chosen={name}
        onChoose={(option) => choose(surname, option === name ? undefined : option)}
      />
      <ol className="grid grid-cols-6 gap-1.5 text-center font-bold sm:grid-cols-12">
        {BOOK.map((entry, index) => (
          <li
            key={entry.surname + entry.name}
            className={cn(
              "rounded-lg bg-secondary py-1.5 transition-[translate,background-color,opacity] duration-300",
              hits[index] ? "-translate-y-1 bg-info text-info-foreground" : chosen && "opacity-45",
            )}
          >
            {entry.surname}
            {entry.name}
          </li>
        ))}
      </ol>
      {chosen && (
        <p aria-live="polite">
          <b>{groups === 1 ? "都挨在一起" : `散在 ${groups} 处`}</b>。
          {groups === 1 ? "翻到开头，往后读就行。" : "只知道名，就得把整本从头翻到尾。"}
        </p>
      )}
    </>
  );
}

const CONDITIONS = ["city = '北京'", "city = '北京' and age = 30", "age = 30"];

export function AskTheDatabase() {
  const database = useDatabase();
  const [plans, setPlans] = useState<string[]>();
  const ask = () => {
    database!.run("create index if not exists by_city on people(city, age)");
    setPlans(
      CONDITIONS.map((condition) => planOf(database!, `select * from people where ${condition}`)),
    );
  };
  return (
    <>
      <Code>create index by_city on people(city, age)</Code>
      <p>这个索引先按城市、再按年龄排。下面三个查询，哪个用不上它？</p>
      <Button disabled={!database} onClick={ask}>
        问数据库打算怎么查
      </Button>
      <ul className="grid gap-2">
        {CONDITIONS.map((condition, index) => {
          const plan = plans?.[index];
          const used = plan?.includes("SEARCH");
          return (
            <li
              key={condition}
              className={cn(
                "rounded-2xl bg-secondary p-3",
                plan &&
                  (used ? "bg-success-soft text-success-ink" : "bg-warning-soft text-warning-ink"),
              )}
            >
              <code className="font-bold">{condition}</code>
              {plan && (
                <p className="text-sm">
                  {used ? "用上了索引" : "没用上，从头看到尾"}：<code>{plan}</code>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const QUERIES = {
  找一个名字: "select * from people where name = 'u123456'",
  找名字的结尾: "select * from people where name like '%3456'",
  找一座城市: "select * from people where city = '成都'",
  找一个年龄: "select * from people where age = 30",
} as const;
const INDEXES = { 按姓名: "people(name)", 按城市和年龄: "people(city, age)" } as const;

export function Playground() {
  const database = useDatabase();
  const [query, setQuery] = useState<keyof typeof QUERIES>("找一个名字");
  const [indexes, setIndexes] = useState<(keyof typeof INDEXES)[]>([]);
  const [run, setRun] = useState<Run & { rows: number }>();

  const start = () => {
    for (const [index, columns] of Object.entries(INDEXES)) {
      database!.run(`drop index if exists "${index}"`);
      if (indexes.includes(index as keyof typeof INDEXES)) {
        database!.run(`create index "${index}" on ${columns}`);
      }
    }
    database!.run("drop index if exists by_name; drop index if exists by_city;");
    const text = QUERIES[query];
    const rows = database!.exec(text)[0]?.values.length ?? 0;
    setRun({ ms: time(database!, text, 3), plan: planOf(database!, text), rows });
  };

  return (
    <>
      <h3 className="text-lg">自己搭配索引和查询，找一个“建了索引也没用”的组合。</h3>
      <Choices
        name="查询"
        options={Object.keys(QUERIES) as (keyof typeof QUERIES)[]}
        chosen={query}
        onChoose={(next) => {
          setQuery(next);
          setRun(undefined);
        }}
      />
      <div role="group" aria-label="索引" className="flex flex-wrap items-center gap-2">
        <b className="min-w-8">索引</b>
        {(Object.keys(INDEXES) as (keyof typeof INDEXES)[]).map((index) => {
          const on = indexes.includes(index);
          return (
            <Button
              key={index}
              size="sm"
              variant="outline"
              aria-pressed={on}
              className={cn(on && "border-info bg-info-soft text-info-ink")}
              onClick={() => {
                setIndexes(on ? indexes.filter((other) => other !== index) : [...indexes, index]);
                setRun(undefined);
              }}
            >
              {index}
            </Button>
          );
        })}
      </div>
      <Code>{QUERIES[query]}</Code>
      <Button disabled={!database} onClick={start}>
        运行
      </Button>
      {run && (
        <div aria-live="polite" className="grid gap-1 rounded-2xl bg-secondary p-4">
          <b>
            找到 {inGroups(run.rows)} 行，用了 {inMs(run.ms)}
          </b>
          <span className="text-sm">
            {run.plan.includes("SEARCH") ? "用上了索引" : "没用上索引"}：<code>{run.plan}</code>
          </span>
        </div>
      )}
      <h4 className="font-bold">也可以自己写 SQL</h4>
      <p>
        先运行一次，看数据库打算怎么查。再写一句 <code>create index by_name on people(name);</code>{" "}
        放在最前面，看看回答变了没有。
      </p>
      <CodeRunner
        label="自己写 SQL"
        language={sql}
        setup={TABLE}
        code="explain query plan select * from people where name = 'u123456';"
      />
    </>
  );
}
