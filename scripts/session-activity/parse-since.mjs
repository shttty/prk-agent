const unitMs = { d: 86_400_000, h: 3_600_000, m: 60_000 };
const isoTimestamp = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))?$/;

export function parseSince(value, now = Date.now()) {
  const duration = /^(\d+)([dhm])$/.exec(value);
  if (duration && Number(duration[1]) > 0) {
    const since = now - Number(duration[1]) * unitMs[duration[2]];
    if (Number.isFinite(new Date(since).getTime())) return since;
  } else if (isoTimestamp.test(value)) {
    const date = value.slice(0, 10);
    const midnight = new Date(`${date}T00:00:00Z`);
    const since = Date.parse(value);
    if (Number.isFinite(since) && Number.isFinite(midnight.getTime()) && midnight.toISOString().startsWith(date)) return since;
  }
  throw new Error("Invalid --since: expected a positive duration (e.g. 7d, 24h, 30m) or an ISO 8601 timestamp with a time zone.");
}
