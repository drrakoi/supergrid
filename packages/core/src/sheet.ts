/** Write cells the way spreadsheets exchange them through the clipboard. */
export function toTsv(rows: readonly (readonly string[])[]) {
  return rows
    .map((row) =>
      row
        .map((text) =>
          /["\t\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text,
        )
        .join("\t"),
    )
    .join("\n");
}

/** Read copied spreadsheet cells, including quoted ones with line breaks. */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const source = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  for (let i = 0; i < source.length; i++) {
    const letter = source[i];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (letter === '"' && !cell) quoted = true;
    else if (letter === "\t" || letter === "\n") {
      rows.at(-1)!.push(cell);
      cell = "";
      if (letter === "\n") rows.push([]);
    } else cell += letter;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

const DAY = 86_400_000;
const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The common difference of a series, if it has one. */
function stepOf(values: readonly number[]) {
  const step = values[1] - values[0];
  return values.every(
    (value, i) => !i || Math.abs(value - values[i - 1] - step) < 1e-9,
  )
    ? step
    : undefined;
}

/**
 * Continue a series: 1, 2 becomes 3, 4 and days move on. Anything without a
 * steady step repeats. A negative direction continues before the first value.
 */
export function fillSeries(
  values: readonly unknown[],
  count: number,
  direction: 1 | -1 = 1,
): unknown[] {
  const size = values.length;
  if (!size) return [];
  const days = values.every(isDay);
  const numbers = days
    ? values.map((value) => Date.parse(value as string) / DAY)
    : values.every((value) => typeof value === "number")
      ? (values as readonly number[])
      : undefined;
  const step = !numbers
    ? undefined
    : size > 1
      ? stepOf(numbers)
      : days
        ? 1
        : undefined;

  return Array.from({ length: count }, (_, i) => {
    if (numbers && step !== undefined) {
      const start = direction > 0 ? numbers[size - 1] : numbers[0];
      const next = start + step * (i + 1) * direction;
      return days
        ? new Date(next * DAY).toISOString().slice(0, 10)
        : Number(next.toFixed(10));
    }
    return direction > 0 ? values[i % size] : values[size - 1 - (i % size)];
  });
}
