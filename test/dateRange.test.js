const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getPreviousUtcDayRange,
  toIsoRange,
} = require("../dist/telegram/dateRange.js");

test("getPreviousUtcDayRange returns the previous UTC calendar day", () => {
  const range = getPreviousUtcDayRange(new Date("2026-10-16T04:00:00+03:00"));

  assert.deepEqual(toIsoRange(range), {
    start: "2026-10-15T00:00:00.000Z",
    end: "2026-10-16T00:00:00.000Z",
  });
});

test("getPreviousUtcDayRange handles month boundaries", () => {
  const range = getPreviousUtcDayRange(new Date("2026-03-01T04:00:00.000Z"));

  assert.deepEqual(toIsoRange(range), {
    start: "2026-02-28T00:00:00.000Z",
    end: "2026-03-01T00:00:00.000Z",
  });
});
