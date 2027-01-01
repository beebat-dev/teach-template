import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "cn";

type SliderProps = Omit<
  SliderPrimitive.Root.Props<number>,
  "value" | "onValueChange" | "aria-label"
> & {
  "aria-label": string;
  value: number;
  /** What a screen reader says for the value, when the number alone does not say it. */
  text?: (value: number) => string;
  onValueChange: (value: number) => void;
};

export function Slider({
  className,
  "aria-label": label,
  text,
  onValueChange,
  ...props
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      className={cn("w-full", className)}
      thumbAlignment="edge"
      onValueChange={(value) => onValueChange(value)}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center py-3 select-none data-disabled:opacity-50">
        <SliderPrimitive.Track className="relative h-3 w-full grow overflow-hidden rounded-full bg-input">
          <SliderPrimitive.Indicator className="h-full bg-info" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={label}
          getAriaValueText={text && ((_, value) => text(value))}
          className="block size-7 shrink-0 rounded-full border-2 border-b-[5px] border-edge bg-white outline-none hover:ring-4 hover:ring-ring/30 has-focus-visible:ring-4 has-focus-visible:ring-ring/50"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}
