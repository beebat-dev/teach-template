import { Timeline } from "@/blocks/timeline.tsx";
import { page } from "./page.tsx";

const events = [
  { at: 1903, when: "1903", name: "First flight", more: <p>It lasted twelve seconds.</p> },
  { at: 1957, when: "1957", name: "First satellite", more: <p>It sent a beep by radio.</p> },
  { at: 1961, when: "1961", name: "First person in space", more: <p>One turn around Earth.</p> },
  { at: 1969, when: "1969", name: "Moon landing", more: <p>Two people walked on the Moon.</p> },
];

export default page("Timeline", <Timeline label="Ways up" events={events} />);
