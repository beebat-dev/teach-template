import { IconCloud, IconDroplet, IconSun } from "@tabler/icons-react";
import { page } from "./page.tsx";

export default page(
  "Icons",
  <p className="flex items-center gap-3">
    <IconSun aria-label="Sun" className="size-10" />
    <IconCloud aria-label="Cloud" className="size-10" />
    <IconDroplet aria-label="Rain" className="size-10" />
  </p>,
);
