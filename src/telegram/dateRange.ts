export interface UnixTimeRange {
  start: number;
  end: number;
}

export function getPreviousUtcDayRange(now: Date = new Date()): UnixTimeRange {
  if (Number.isNaN(now.getTime())) {
    throw new Error("Cannot calculate a search range from an invalid date.");
  }

  const currentDayStartMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const oneDayMs = 24 * 60 * 60 * 1_000;

  return {
    start: (currentDayStartMs - oneDayMs) / 1_000,
    end: currentDayStartMs / 1_000,
  };
}

export function toIsoRange(range: UnixTimeRange): {
  start: string;
  end: string;
} {
  return {
    start: new Date(range.start * 1_000).toISOString(),
    end: new Date(range.end * 1_000).toISOString(),
  };
}
