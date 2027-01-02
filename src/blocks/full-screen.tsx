import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import { cn } from "cn";
import { useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";

type FullScreenProps = {
  /** Names the part for a screen reader. */
  label: string;
  /** Stays in its place in the page, so a game or a video goes on when the size changes. */
  children: ReactNode;
};

/** A video, a game or slides, with a button that shows them in full screen. */
export function FullScreen({ label, children }: FullScreenProps) {
  const text = useLabel();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const scrolled = useRef<number>(undefined);
  const [full, setFull] = useState(false);

  // A player inside can have a full screen of its own, and then this part is still `:fullscreen`.
  const inBrowser = () => frame.current!.matches(":fullscreen");
  const follow = () => setFull(inBrowser() || dialog.current!.open);

  useEffect(() => {
    document.addEventListener("fullscreenchange", follow);
    return () => document.removeEventListener("fullscreenchange", follow);
  }, []);

  // The page was shorter without the part, so the browser may have scrolled it. Chrome gives the
  // window its old size back only after this, and until then the page may not scroll far enough.
  useLayoutEffect(() => {
    if (full || scrolled.current === undefined) return;
    button.current!.focus({ preventScroll: true });
    const restore = () => scrollTo({ top: scrolled.current, behavior: "instant" });
    restore();
    addEventListener("resize", restore, { signal: AbortSignal.timeout(1000) });
  }, [full]);

  const enter = async () => {
    scrolled.current = scrollY;
    try {
      await frame.current!.requestFullscreen();
    } catch {
      // On an iPhone only a video has a full screen, and the method is missing.
      dialog.current!.showModal();
      follow();
    }
  };
  const leave = () => {
    if (inBrowser()) void document.exitFullscreen();
    else dialog.current!.close();
  };

  return (
    <dialog
      ref={dialog}
      role="group"
      aria-label={label}
      onClose={follow}
      className="static m-0 block size-auto max-h-none max-w-none border-0 bg-transparent p-0 text-inherit [&:modal]:fixed [&:modal]:size-full"
    >
      <div
        ref={frame}
        data-full-screen={full || undefined}
        className={cn(full && "relative flex h-full flex-col bg-background")}
      >
        <div className={full ? "absolute top-2 right-2 z-10" : "flex justify-end pb-2"}>
          <Button
            ref={button}
            variant={full ? "outline" : "ghost"}
            size="sm"
            onClick={full ? leave : () => void enter()}
          >
            {full ? <IconArrowsMinimize aria-hidden /> : <IconArrowsMaximize aria-hidden />}
            <span className={cn(full && "sr-only")}>
              {text(full ? "leaveFullScreen" : "fullScreen")}
            </span>
          </Button>
        </div>
        <div className={cn(full && "min-h-0 flex-1 overflow-auto overscroll-contain")}>
          {children}
        </div>
      </div>
    </dialog>
  );
}
