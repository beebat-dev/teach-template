import { pinyin } from "pinyin-pro";
import { cn } from "cn";

type PinyinProps = {
  text: string;
  /** Checked readings by the place of the character, counted from 0. They win over the library's. */
  readings?: Record<number, string>;
  className?: string;
};

const NO_READINGS: Record<number, string> = {};

/** Chinese text with its pinyin above. */
export function Pinyin({ text, readings = NO_READINGS, className }: PinyinProps) {
  return (
    <p lang="zh" className={cn("text-2xl leading-[2.4]", className)}>
      {pinyin(text, { type: "all" }).map(({ origin, pinyin: reading, isZh }, place) =>
        isZh ? (
          <ruby key={place} className="mx-0.5">
            {origin}
            <rt className="text-sm text-muted-foreground">{readings[place] ?? reading}</rt>
          </ruby>
        ) : (
          origin
        ),
      )}
    </p>
  );
}
