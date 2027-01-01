import { cn } from "cn";
import { Button } from "./button.tsx";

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
