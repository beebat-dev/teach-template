import type { ComponentProps } from "react";
import { cn } from "cn";

/** A named thing in a picture that the person can choose, such as a box of a flow. */
export function Pick({
  picked,
  className,
  ...props
}: ComponentProps<"button"> & { picked?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      className={cn(
        "rounded-xl border-2 border-border bg-card px-3 py-1.5 text-sm leading-tight font-bold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
        picked && "border-info bg-info-soft text-info-ink",
        className,
      )}
      {...props}
    />
  );
}
