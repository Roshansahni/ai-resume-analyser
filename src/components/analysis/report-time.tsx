"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "Asia/Kolkata";

export function formatReportTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
    timeZoneName: "short",
  }).format(new Date(value));
}

export function ReportTime({ value }: { value: string }) {
  // Keep initial server and hydration output identical until the device zone is known.
  const timeZone = useSyncExternalStore(subscribe, browserZone, serverZone);
  if (!Number.isFinite(Date.parse(value))) return <>Date unavailable</>;
  return <time dateTime={value}>{formatReportTime(value, timeZone)}</time>;
}
