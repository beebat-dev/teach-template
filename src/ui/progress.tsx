import { cn } from "cn";
import { Progress as ProgressPrimitive } from "@base-ui/react/progress";

type ProgressProps = { label: string; value: number; className?: string };

export function Progress({ label, value, className }: ProgressProps) {
  return (
    <ProgressPrimitive.Root aria-label={label} value={value} className={cn("flex-1", className)}>
      <ProgressPrimitive.Track className="h-4 overflow-hidden rounded-full bg-muted">
        <ProgressPrimitive.Indicator className="h-full rounded-full bg-primary shadow-[inset_0_4px_0_#ffffff40] transition-[width] duration-500" />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  );
}
