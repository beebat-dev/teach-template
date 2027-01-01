import { useState } from "react";
import { motion } from "motion/react";
import { cn } from "cn";
import { Button } from "@/ui/button.tsx";

export const inGroups = (value: number) => value.toLocaleString("en-US");

const SHIRTS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--star)",
];

export function Person({ shirt }: { shirt: number }) {
  return (
    <svg aria-hidden viewBox="0 0 20 30">
      <circle cx="10" cy="8" r="6" fill="#f2c9a0" />
      <path d="M4 7a6 6 0 0 1 12 0q-6-3-12 0Z" fill="#4a3728" />
      <path d="M1 30V24a9 8 0 0 1 18 0v6Z" fill={SHIRTS[shirt % SHIRTS.length]} />
    </svg>
  );
}

/** A row of buttons of which one is chosen. */
export function Choices<Value extends string>({
  name,
  options,
  chosen,
  onChoose,
}: {
  name?: string;
  options: readonly Value[];
  chosen?: Value;
  onChoose: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap items-center gap-2">
      {name && <b className="min-w-8">{name}</b>}
      {options.map((option) => (
        <Button
          key={option}
          size="sm"
          variant="outline"
          aria-pressed={chosen === option}
          className={cn(chosen === option && "border-info bg-info-soft text-info-ink")}
          onClick={() => onChoose(option)}
        >
          {option}
        </Button>
      ))}
    </div>
  );
}

const IN_CROWD = 24;

type CrowdProps = {
  left: number;
  /** How many looks there were. Each one plays the movement again. */
  round: number;
  /** The part of the crowd that stays, from 0 to 1. */
  kept: { from: number; to: number };
  found: boolean;
  onLook: (place: number) => void;
};

export function Crowd({ left, round, kept, found, onLook }: CrowdProps) {
  const shown = Math.min(IN_CROWD, left);
  const places = Array.from({ length: IN_CROWD }, (_, index) => (index + 0.5) / IN_CROWD);
  const leaving = round ? places.filter((place) => place < kept.from || place > kept.to) : [];
  return (
    <button
      aria-label={`在剩下的 ${inGroups(left)} 人里点一个位置`}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const byKeyboard = event.detail === 0;
        onLook(byKeyboard ? 0.5 : (event.clientX - box.left) / box.width);
      }}
      className="relative h-40 w-full overflow-hidden rounded-2xl border-2 border-info bg-info-soft outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <span key={`gone-${round}`} aria-hidden className="absolute inset-0">
        {leaving.map((place, index) => (
          <motion.span
            key={place}
            className="absolute bottom-3 w-[4%]"
            style={{ left: `${place * 100 - 2}%` }}
            initial={{ y: 0, opacity: 1, rotate: 0 }}
            animate={{ y: 120, opacity: 0, rotate: index % 2 ? 50 : -50 }}
            transition={{ duration: 0.5, delay: (index % 6) * 0.03 }}
          >
            <Person shirt={index} />
          </motion.span>
        ))}
      </span>
      <motion.span
        key={`kept-${round}`}
        aria-hidden
        className="absolute bottom-3 flex items-end justify-around"
        initial={{
          left: `${kept.from * 100}%`,
          width: `${Math.max(4, (kept.to - kept.from) * 100)}%`,
        }}
        animate={{ left: "0%", width: "100%" }}
        transition={{ duration: 0.45, delay: round ? 0.15 : 0 }}
      >
        {found ? (
          <motion.span
            className="w-14"
            initial={{ scale: 0.5 }}
            animate={{ scale: [0.5, 1.25, 1] }}
          >
            <Person shirt={0} />
          </motion.span>
        ) : (
          Array.from({ length: shown }, (_, index) => (
            <span key={index} className="max-w-9" style={{ width: `${Math.min(18, 96 / shown)}%` }}>
              <Person shirt={index + round} />
            </span>
          ))
        )}
      </motion.span>
      <span className="absolute top-2 left-1/2 -translate-x-1/2 rounded-lg bg-card px-3 text-lg font-extrabold whitespace-nowrap text-info-ink">
        {found ? "找到小林了！" : `还剩 ${inGroups(left)} 人`}
      </span>
    </button>
  );
}

const HALVES = [1_000_000, 500_000, 250_000, 125_000, 62_500];

/** Each look leaves half of the list. */
export function Halves() {
  return (
    <div
      role="img"
      aria-label="每看一次，剩下的人减少一半。看 20 次以后只剩 1 人。"
      className="grid gap-1.5 text-sm font-bold"
    >
      {HALVES.map((left, looks) => (
        <div key={left} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <span className="text-right tabular-nums">{looks ? `看 ${looks} 次` : "开始"}</span>
          <motion.span
            className="flex h-8 items-center rounded-lg bg-info px-3 whitespace-nowrap text-info-foreground tabular-nums max-sm:px-2 max-sm:text-xs"
            initial={{ width: "100%" }}
            whileInView={{ width: `${100 / 2 ** looks}%` }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: looks * 0.25 }}
          >
            {looks < 3 && inGroups(left)}
          </motion.span>
        </div>
      ))}
      <div className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
        <span className="text-right">看 20 次</span>
        <span className="flex items-center gap-2">
          <span className="h-8 w-1 rounded-full bg-info" />
          只剩 1 人
        </span>
      </div>
    </div>
  );
}

/** For the smaller question: 2 million people, one look. */
export function OneLook() {
  const [looked, setLooked] = useState(false);
  return (
    <div className="grid gap-2">
      <div className="flex h-14 gap-1 overflow-hidden rounded-xl">
        {["前 100 万人", "后 100 万人"].map((half, index) => (
          <motion.div
            key={half}
            className="grid flex-1 place-items-center rounded-xl bg-info font-extrabold text-info-foreground"
            animate={
              looked && index ? { y: 70, opacity: 0, rotate: 8 } : { y: 0, opacity: 1, rotate: 0 }
            }
          >
            {half}
          </motion.div>
        ))}
      </div>
      <Button size="sm" variant="outline" onClick={() => setLooked(!looked)}>
        {looked ? "放回去" : "看一眼正中间的人"}
      </Button>
    </div>
  );
}

const CELLS = 200;

/** The table as 200 cells of 1,000 people, and the way the database takes to the one in `at`. */
export function Track({ mode, at }: { mode?: "scan" | "seek"; at: number }) {
  const jumps: number[] = [];
  let low = 0;
  let high = CELLS - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    jumps.push(middle);
    if (middle === at) break;
    if (middle < at) low = middle + 1;
    else high = middle - 1;
  }
  const shown = jumps.slice(-4);
  const label = {
    scan: "从第一格一直看到最后一格",
    seek: `跳 ${shown.length} 下就到了`,
    none: "20 万人，每格 1000 人",
  }[mode ?? "none"];
  return (
    <div
      key={mode}
      role="img"
      aria-label={label}
      className="grid grid-cols-[repeat(20,1fr)] gap-1 sm:grid-cols-[repeat(25,1fr)]"
    >
      {Array.from({ length: CELLS }, (_, cell) => {
        const jump = shown.indexOf(cell);
        const visited = mode === "scan" || (mode === "seek" && jump >= 0);
        return (
          <motion.span
            key={cell}
            className={cn(
              "aspect-square rounded-[4px] bg-muted",
              mode && cell === at && "outline-3 outline-success",
            )}
            initial={false}
            animate={
              visited
                ? {
                    backgroundColor: mode === "scan" ? "var(--chart-2)" : "var(--chart-1)",
                    scale: [1, 1.5, 1],
                  }
                : {}
            }
            transition={{ delay: mode === "scan" ? cell * 0.011 : jump * 0.35, duration: 0.3 }}
          />
        );
      })}
    </div>
  );
}

const TABLE = ["周洋", "陈静", "王伟", "李敏", "赵磊", "孙芳"] as const;
const SORTED = ["陈静", "李敏", "孙芳", "王伟", "赵磊", "周洋"] as const;
const ROW = 40;

/** The index on the left is sorted and says in which row of the table each person is. */
export function IndexAndTable() {
  const [chosen, setChosen] = useState<(typeof SORTED)[number]>("李敏");
  const from = SORTED.indexOf(chosen);
  const to = TABLE.indexOf(chosen);
  const middle = (row: number) => row * ROW + ROW / 2;
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[1fr_4rem_1fr] gap-y-1 text-sm font-bold sm:grid-cols-[1fr_7rem_1fr]">
        <span>索引，按姓名排好</span>
        <span />
        <span>表，先来的在前面</span>
        <ol className="overflow-hidden rounded-xl border-2 bg-card">
          {SORTED.map((name) => (
            <li key={name} style={{ height: ROW }}>
              <button
                aria-pressed={chosen === name}
                onClick={() => setChosen(name)}
                className={cn(
                  "flex h-full w-full items-center justify-between px-3 -outline-offset-2 hover:bg-muted",
                  chosen === name && "bg-info! text-info-foreground",
                )}
              >
                {name}
                <span className="opacity-75">第 {TABLE.indexOf(name) + 1} 行</span>
              </button>
            </li>
          ))}
        </ol>
        <svg
          aria-hidden
          viewBox={`0 0 100 ${ROW * TABLE.length}`}
          preserveAspectRatio="none"
          className="w-full"
          style={{ height: ROW * TABLE.length }}
        >
          <motion.path
            key={chosen}
            d={`M2,${middle(from)} C50,${middle(from)} 50,${middle(to)} 98,${middle(to)}`}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth="5"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5 }}
          />
        </svg>
        <ol className="overflow-hidden rounded-xl border-2 bg-card">
          {TABLE.map((name) => (
            <li
              key={name}
              style={{ height: ROW }}
              className={cn(
                "flex items-center px-3",
                chosen === name && "bg-info text-info-foreground",
              )}
            >
              {name}
            </li>
          ))}
        </ol>
      </div>
      <p className="text-sm text-muted-foreground">点左边的名字，看索引把你带到哪一行。</p>
    </div>
  );
}

const PLACES = ["表", "索引 1", "索引 2", "索引 3"];

/** For the smaller question: a new person is written into the table, and then into each index. */
export function FourPlaces() {
  const [written, setWritten] = useState(0);
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-4 gap-2 text-center text-sm font-bold text-foreground">
        {PLACES.map((place, index) => (
          <div key={place} className="grid h-20 content-between rounded-xl bg-card p-2">
            <span>{place}</span>
            {index < written ? (
              <motion.span
                initial={{ y: -24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="rounded-md bg-primary text-primary-foreground"
              >
                小林
              </motion.span>
            ) : (
              <span className="rounded-md border-2 border-dashed border-current/30">空</span>
            )}
          </div>
        ))}
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={written === PLACES.length}
        onClick={() => setWritten(written + 1)}
      >
        {written ? "再写下一处" : "把小林写进表里"}
      </Button>
    </div>
  );
}

const SHARES = { "1 行": 1, "10 行": 10, "50 行": 50 } as const;

/** From the sorted index back to rows that lie anywhere in the table. */
export function JumpsBack() {
  const [chosen, setChosen] = useState<keyof typeof SHARES>("1 行");
  const jumps = SHARES[chosen];
  const cell = (index: number) => {
    const place = (index * 37) % 100;
    return { x: 22 + (place % 25) * 24, y: 96 + Math.floor(place / 25) * 18 };
  };
  return (
    <div className="grid gap-3">
      <Choices
        name="从 100 行里取"
        options={Object.keys(SHARES) as (keyof typeof SHARES)[]}
        chosen={chosen}
        onChoose={setChosen}
      />
      <svg
        viewBox="0 0 620 186"
        role="img"
        aria-label={`要从索引跳回表里 ${jumps} 次`}
        className="w-full"
      >
        <g fontSize="15" fontWeight="800" fill="var(--foreground)">
          <text x="10" y="16">
            索引，排好了序
          </text>
          <text x="10" y="181">
            表，没有按这个顺序放
          </text>
        </g>
        <rect x="10" y="24" width="600" height="20" rx="8" fill="var(--muted)" />
        <rect x="10" y="24" width={6 * jumps} height="20" rx="8" fill="var(--chart-1)" />
        {Array.from({ length: 100 }, (_, index) => {
          const { x, y } = cell(index);
          const color = index < jumps ? "var(--chart-1)" : "var(--muted)";
          return (
            <rect key={index} x={x - 9} y={y - 6} width="18" height="13" rx="4" fill={color} />
          );
        })}
        {Array.from({ length: jumps }, (_, index) => {
          const { x, y } = cell(index);
          const start = 13 + index * 6;
          return (
            <motion.path
              key={`${chosen}-${index}`}
              d={`M${start},44 Q${start},70 ${x},${y - 6}`}
              fill="none"
              stroke="var(--chart-1)"
              strokeWidth="1.5"
              strokeOpacity=".7"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.3, delay: index * 0.02 }}
            />
          );
        })}
      </svg>
    </div>
  );
}

const SEARCHES = { 某个邮箱: 1, 所有女性: 50, 同意条款的人: 97 } as const;

/** For the smaller question: how many of 100 people a condition finds. */
export function OfHundred() {
  const [chosen, setChosen] = useState<keyof typeof SEARCHES>();
  const found = chosen ? SEARCHES[chosen] : 0;
  return (
    <div className="grid gap-2">
      <Choices
        name="找"
        options={Object.keys(SEARCHES) as (keyof typeof SEARCHES)[]}
        chosen={chosen}
        onChoose={setChosen}
      />
      <div
        role="img"
        aria-label={chosen ? `100 个人里找到 ${found} 个` : "100 个人"}
        className="grid grid-cols-[repeat(25,1fr)] gap-0.5 rounded-xl bg-card p-2"
      >
        {Array.from({ length: 100 }, (_, index) => {
          const hit = (index * 37) % 100 < found;
          return (
            <motion.span
              key={index}
              animate={{ opacity: hit || !chosen ? 1 : 0.18, y: hit ? -2 : 0 }}
            >
              <Person shirt={hit ? 0 : 4} />
            </motion.span>
          );
        })}
      </div>
    </div>
  );
}

const AUTHORS = ["陈默", "李青", "王晚", "周远"];
const YEARS = [2019, 2020, 2021, 2022, 2023];
const SPINES = ["#7fd0f7", "#ffc266", "#a5e065", "#dfb0ff"];
const PULLS = {
  李青的书: (author: string) => author === "李青",
  "李青 2021 年的书": (author: string, year: number) => author === "李青" && year === 2021,
  "2021 年的书": (_: string, year: number) => year === 2021,
};

/** Books sorted by author, and by year for the same author. */
export function Shelf() {
  const [chosen, setChosen] = useState<keyof typeof PULLS>();
  return (
    <div className="grid gap-2">
      <Choices
        name="抽出"
        options={Object.keys(PULLS) as (keyof typeof PULLS)[]}
        chosen={chosen}
        onChoose={setChosen}
      />
      <div
        role="img"
        aria-label={
          chosen
            ? `${chosen}${chosen === "2021 年的书" ? "散在 4 处" : "挨在一起"}`
            : "书架，先按作者排，再按年份排"
        }
        className="grid grid-cols-4 rounded-xl bg-card px-2 pt-7 text-foreground"
      >
        {AUTHORS.map((author, shelf) => (
          <div key={author}>
            <div className="flex items-end gap-px border-b-8 border-[#b98a5a] px-0.5">
              {YEARS.map((year) => {
                const pulled = chosen !== undefined && PULLS[chosen](author, year);
                return (
                  <motion.span
                    key={year}
                    animate={{ y: pulled ? -18 : 0, opacity: !chosen || pulled ? 1 : 0.35 }}
                    className="grid h-16 flex-1 place-items-center rounded-t-sm text-[11px] font-extrabold text-[#1d1d1d]"
                    style={{ background: SPINES[shelf] }}
                  >
                    <span className="[writing-mode:vertical-rl]">{year}</span>
                  </motion.span>
                );
              })}
            </div>
            <p className="py-1 text-center text-xs font-bold">{author}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const CITIES = ["北京", "成都", "上海"];
const AGES = [25, 30, 35, 40];

/** An index on city and then age: which rows lie together. */
export function CityThenAge() {
  const [by, setBy] = useState<"城市是成都" | "年龄是 30">("城市是成都");
  return (
    <div className="grid gap-3">
      <Choices name="找" options={["城市是成都", "年龄是 30"]} chosen={by} onChoose={setBy} />
      <ol
        aria-label="先按城市、再按年龄排好的索引"
        className="grid grid-cols-4 gap-1.5 text-center text-sm font-bold sm:grid-cols-6"
      >
        {CITIES.flatMap((city) =>
          AGES.map((age) => {
            const hit = by === "城市是成都" ? city === "成都" : age === 30;
            return (
              <motion.li
                key={`${city}${age}`}
                animate={{ y: hit ? -3 : 0 }}
                className={cn(
                  "rounded-lg bg-card py-2",
                  hit ? "bg-info text-info-foreground" : "opacity-60",
                )}
              >
                {city} {age}
              </motion.li>
            );
          }),
        )}
      </ol>
      <p aria-live="polite" className="font-bold">
        {by === "城市是成都" ? "挨在一起，翻到开头往后读就行。" : "散在三处，只好从头看到尾。"}
      </p>
    </div>
  );
}
