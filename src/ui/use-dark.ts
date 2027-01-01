import { useSyncExternalStore } from "react";

const query = matchMedia("(prefers-color-scheme: dark)");

const subscribe = (changed: () => void) => {
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/** For a library that takes a theme. Everything else follows the variables in theme.css. */
export const useDark = () => useSyncExternalStore(subscribe, () => query.matches);
