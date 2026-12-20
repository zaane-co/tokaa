"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** A date in the viewer's own time zone (the server runs in UTC). */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    noop,
    () => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return <span suppressHydrationWarning>{text}</span>;
}
