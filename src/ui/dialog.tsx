import type { ReactNode } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { IconX } from "@tabler/icons-react";
import { Button } from "./button.tsx";

type DialogProps = {
  trigger: ReactNode;
  title: ReactNode;
  /** Names the button that closes the dialog. */
  close: string;
  children: ReactNode;
};

/** Covers the page until the person closes it with the button, Escape or a click beside it. */
export function Dialog({ trigger, title, close, children }: DialogProps) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger className="cursor-pointer rounded-sm font-bold text-info-ink underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
        {trigger}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-30 bg-black/50 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-40 flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-xl -translate-1/2 flex-col overflow-hidden rounded-3xl border-2 border-border bg-card text-card-foreground outline-none transition-[opacity,scale] duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div className="flex items-center justify-between gap-3 border-b-2 border-border py-3 pr-3 pl-6">
            <DialogPrimitive.Title className="text-xl">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label={close} render={<Button variant="ghost" size="sm" />}>
              <IconX aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <div className="grid gap-5 overflow-y-auto overscroll-contain p-5 sm:p-6">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
