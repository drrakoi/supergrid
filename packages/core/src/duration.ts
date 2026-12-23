/** Write minutes as hours and minutes, for example 450 as "7:30". */
export function formatDuration(minutes: number) {
  const whole = Math.round(Math.abs(minutes));
  const text = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  return minutes < 0 && whole ? "-" + text : text;
}

/**
 * Read minutes from how people type time: "7:30", "7.5", "7,5", "7h 30m" or
 * "45m". A bare number means hours. Returns undefined for anything else.
 */
export function parseDuration(text: string): number | undefined {
  const value = text.trim().toLowerCase().replace(",", ".");
  const clock = /^(\d+):([0-5]?\d)$/.exec(value);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const units = /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/.exec(
    value,
  );
  if (value && units)
    return Math.round(Number(units[1] ?? 0) * 60) + Number(units[2] ?? 0);
  return /^(\d+\.?\d*|\.\d+)$/.test(value)
    ? Math.round(Number(value) * 60)
    : undefined;
}
