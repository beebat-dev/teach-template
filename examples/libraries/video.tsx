import { Video } from "@/blocks/video.tsx";
import captions from "./clip.vtt";
import clip from "./clip.webm";
import { page } from "./page.tsx";

export default page(
  "Video",
  <Video
    title="A test picture that counts seconds"
    author="teach-template"
    license="MIT"
    from={2}
    to={4}
    file={clip}
    captions={captions}
  />,
);
