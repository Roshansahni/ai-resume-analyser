import assert from "node:assert/strict";
import test from "node:test";
import { formatReportTime } from "../src/components/analysis/report-time";

test("report and history convert a UTC instant to the viewer's zone", () => {
  const instant = "2026-12-30T12:47:00+00:00";
  assert.match(formatReportTime(instant, "Asia/Kolkata"), /30 Dec 2026, 6:17\s*pm (IST|GMT\+5:30)/i);
  assert.match(formatReportTime(instant, "UTC"), /12:47\s*pm UTC/i);
});

test("late UTC reports roll over to the next local date", () => {
  assert.match(formatReportTime("2026-12-31T19:05:00Z", "Asia/Kolkata"), /1 Jan 2027, 12:35\s*am/i);
});
