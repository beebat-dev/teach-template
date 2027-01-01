import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";

type OptionsProps = {
  /** The id of the element that asks. */
  labelledBy: string;
  options: string[];
  value: string;
  onPick: (option: string) => void;
  /** The option to mark as right. */
  right?: string;
  disabled?: boolean;
};

export function Options({ labelledBy, options, value, onPick, right, disabled }: OptionsProps) {
  return (
    <RadioGroup
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(picked) => onPick(picked as string)}
      disabled={disabled}
      className="grid gap-3"
    >
      {options.map((option, index) => (
        <Radio.Root
          key={option}
          value={option}
          nativeButton
          render={<button />}
          className={cn(
            "press flex w-full items-center gap-3 rounded-2xl border-border bg-card px-4 py-3 text-left font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40 data-checked:border-info data-checked:bg-info-soft data-checked:text-info-ink data-disabled:cursor-default",
            right === option && "border-success! bg-success-soft! text-success-ink!",
          )}
        >
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-lg border-2 border-current/25 text-sm"
          >
            {index + 1}
          </span>
          {option}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
