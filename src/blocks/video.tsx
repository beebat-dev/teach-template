import { type ReactNode, type SyntheticEvent, useEffect, useRef, useState } from "react";
import { IconPlayerPlayFilled, IconWifi } from "@tabler/icons-react";
import { useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";
import { FullScreen } from "./full-screen.tsx";

type Excerpt = {
  title: string;
  author: string;
  /** The excerpt, in seconds of the whole video. */
  from: number;
  to: number;
};

type FileVideo = Excerpt & {
  /** The address that the import of a video file gives. */
  file: string;
  /** The address that the import of a WebVTT file gives. Its times are those of the whole video. */
  captions?: string;
  /** Where the file is from. */
  url?: string;
  license?: string;
};

type OnlineVideo = Excerpt &
  (
    | {
        /** The id of the video, such as `aqz-KE-bpKQ`. */
        youtube: string;
        /** The language of the captions to show, such as `en`. */
        captions?: string;
      }
    | {
        /** The id of the video, such as `BV1GJ411x7h7`. */
        bilibili: string;
        /** Which video, when several have one id. */
        part?: number;
      }
  );

/** As the sites write a time: 1:05, and 1:02:05 from an hour on. */
function clock(time: number): string {
  const [hours, minutes, seconds] = [time / 3600, (time / 60) % 60, time % 60].map(Math.floor);
  const two = (part = 0) => String(part).padStart(2, "0");
  return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

const FRAME = "aspect-video w-full rounded-2xl full-screen:min-h-0 full-screen:flex-1";
const SCREEN = `${FRAME} bg-black outline-none focus-visible:ring-3 focus-visible:ring-ring full-screen:aspect-auto full-screen:rounded-none`;

/** A video and what is known about it. In full screen the row at the top is for the way back. */
function Figure({
  title,
  video,
  children,
}: {
  title: string;
  video: ReactNode;
  children: ReactNode;
}) {
  return (
    <FullScreen label={title}>
      <figure className="grid grid-cols-[minmax(0,1fr)] gap-2 full-screen:flex full-screen:h-full full-screen:flex-col full-screen:pt-14">
        {video}
        <figcaption className="text-sm text-muted-foreground full-screen:px-4 full-screen:pb-2">
          {children}
        </figcaption>
      </figure>
    </FullScreen>
  );
}

function Original({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
      {children}
    </a>
  );
}

/** Pauses once at the end of the excerpt, so that a person who wants to see more can play on. */
function useStop(to: number) {
  const past = useRef(false);
  return (time: number, pause: () => void) => {
    if (time >= to && !past.current) pause();
    past.current = time >= to;
  };
}

function Local({ title, author, from, to, file, captions, url, license }: FileVideo) {
  const stop = useStop(to);
  const start = ({ currentTarget: video }: SyntheticEvent<HTMLVideoElement>) => {
    video.currentTime = from;
  };
  const player = (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- Some videos have no speech.
    <video
      src={file}
      aria-label={title}
      controls
      controlsList="nofullscreen"
      playsInline
      preload="metadata"
      onLoadedMetadata={start}
      onTimeUpdate={({ currentTarget: video }) => stop(video.currentTime, () => video.pause())}
      className={SCREEN}
    >
      {captions && <track kind="captions" src={captions} default />}
    </video>
  );
  return (
    <Figure title={title} video={player}>
      {url ? <Original url={url}>{title}</Original> : title}
      {[author, license, `${clock(from)}-${clock(to)}`].filter(Boolean).map((text) => ` · ${text}`)}
    </Figure>
  );
}

const YOUTUBE = "https://www.youtube.com";
const BILIBILI = "https://www.bilibili.com";

/** Where a video is on its site, its player, and how the page names that site. */
function siteOf(video: OnlineVideo) {
  const from = Math.floor(video.from);
  if ("youtube" in video)
    return {
      name: "YouTube",
      address: YOUTUBE,
      original: `${YOUTUBE}/watch?v=${video.youtube}&t=${from}s`,
      player: `${YOUTUBE}/embed/${video.youtube}?${new URLSearchParams({
        autoplay: "1",
        playsinline: "1",
        enablejsapi: "1",
        origin: location.origin,
        start: String(from),
        end: String(Math.ceil(video.to)),
        ...(video.captions && { cc_load_policy: "1", cc_lang_pref: video.captions }),
      })}`,
    };
  return {
    name: "Bilibili",
    address: BILIBILI,
    original: `${BILIBILI}/video/${video.bilibili}/?p=${video.part ?? 1}&t=${from}`,
    player: `https://player.bilibili.com/player.html?${new URLSearchParams({
      bvid: video.bilibili,
      p: String(video.part ?? 1),
      t: String(from),
      autoplay: "1",
      danmaku: "0",
    })}`,
  };
}

/** Whether the site answers now. Without `no-store` the cache would answer for it. */
async function reaches(site: string) {
  if (!navigator.onLine) return false;
  try {
    const signal = AbortSignal.timeout(8000);
    await fetch(`${site}/robots.txt`, { mode: "no-cors", cache: "no-store", signal });
    return true;
  } catch {
    return false;
  }
}

/** The time in a message of YouTube's player, which comes as JSON in a text. */
function timeIn(message: unknown): number | undefined {
  try {
    const { info } = JSON.parse(String(message)) as { info?: { currentTime?: number } | null };
    return info?.currentTime;
  } catch {
    return undefined;
  }
}

/** The player of the site. The one of YouTube says what time it is once the page listens. */
function SitePlayer({ title, src, to }: { title: string; src: string; to: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stop = useStop(to);
  const tell = (message: object) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ id: 1, ...message }), YOUTUBE);
  // The button to play had the focus, and it is gone.
  useEffect(() => frame.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const hear = ({ source, data }: MessageEvent<unknown>) => {
      if (source !== frame.current?.contentWindow) return;
      const time = timeIn(data);
      if (time !== undefined)
        stop(time, () => tell({ event: "command", func: "pauseVideo", args: "" }));
    };
    addEventListener("message", hear);
    return () => removeEventListener("message", hear);
  });
  const listen = () => {
    if (src.startsWith(YOUTUBE)) tell({ event: "listening", channel: "widget" });
  };
  return (
    // oxlint-disable-next-line react/iframe-missing-sandbox -- The site is another origin, and its player needs the sign-in.
    <iframe
      ref={frame}
      title={title}
      src={src}
      onLoad={listen}
      allow="autoplay; encrypted-media; fullscreen"
      // YouTube plays only in a page that says where it is from.
      referrerPolicy="strict-origin-when-cross-origin"
      className={SCREEN}
    />
  );
}

/** The player of the site takes the place of the card only once the person chooses to play. */
function Online(video: OnlineVideo) {
  const text = useLabel();
  const { title, author, from, to } = video;
  const site = siteOf(video);
  const [state, setState] = useState<"card" | "asking" | "unreachable" | "playing">("card");
  const play = async () => {
    setState("asking");
    setState((await reaches(site.address)) ? "playing" : "unreachable");
  };
  const about = (
    <>
      <p className="font-bold">{title}</p>
      <p className="text-sm text-muted-foreground">
        {author} · {clock(to - from)}
      </p>
    </>
  );
  const note = (
    <>
      <IconWifi aria-hidden className="mr-1 inline size-4" />
      {text("needsNetwork", { site: site.name })}
    </>
  );
  /** The player of Bilibili has no end time and tells the page nothing, so the person stops it. */
  const link = (stops: boolean) => (
    <>
      {!stops && (
        <span className="font-bold text-foreground">
          {text("watchUntil", { time: clock(to) })} ·{" "}
        </span>
      )}
      <Original url={site.original}>{text("openOriginal", { site: site.name })}</Original>
    </>
  );
  // A page on disk cannot say where it is from, and then YouTube does not play.
  if ("youtube" in video && location.protocol === "file:")
    return (
      <div className="grid gap-2 rounded-2xl bg-secondary p-4">
        {about}
        <p className="text-sm">{note}</p>
        <p className="text-sm text-muted-foreground">{link(false)}</p>
      </div>
    );
  const card = (
    <div
      className={`${FRAME} grid content-center justify-items-center gap-2 bg-secondary p-4 text-center`}
    >
      {about}
      <Button size="sm" onClick={state === "asking" ? undefined : play}>
        <IconPlayerPlayFilled aria-hidden />
        {text(state === "unreachable" ? "tryAgain" : "play")}
      </Button>
      <p role="status" className="text-sm">
        {state === "unreachable" ? text("unreachableSite", { site: site.name }) : note}
      </p>
    </div>
  );
  return (
    <Figure
      title={title}
      video={state === "playing" ? <SitePlayer title={title} src={site.player} to={to} /> : card}
    >
      {link("youtube" in video)}
    </Figure>
  );
}

/** An excerpt of a video that plays in the lesson, from a file, YouTube or Bilibili. */
export const Video = (video: FileVideo | OnlineVideo) =>
  "file" in video ? <Local {...video} /> : <Online {...video} />;
