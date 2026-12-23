import { formatDuration, type Key } from "@supergrid/core";
import type { CellDetails, Column } from "./types.js";

export interface DayColumnsOptions<T extends object> {
  /** Holds minutes by ISO date, for example `{ "2026-12-21": 450 }`. */
  key: Key<T>;
  /** First day, as an ISO date. */
  from: string;
  /** Number of days. Defaults to 7. */
  days?: number;
  /** Heading above the days, for example "Week 52". */
  group?: string;
  /** Expected minutes per working day. Shows progress and marks overtime. */
  target?: number;
  /** Return a text instead of false to explain why a day is locked. */
  editable?: boolean | ((row: T) => boolean | string);
  /** What a day opens below its row, such as the entries of that day. */
  details?: (date: string) => CellDetails<T>;
  /** Heading of the total column. False leaves the column out. */
  total?: string | false;
  locale?: string;
}

const DAY = 86_400_000;

/** One editable column per day, and a total. The core of a timesheet. */
export function dayColumns<T extends object>({
  key,
  from,
  days = 7,
  group,
  target,
  editable = true,
  details,
  total = "Total",
  locale = "en-GB",
}: DayColumnsOptions<T>): Column<T>[] {
  const hours = (row: T) =>
    (row[key] ?? {}) as Record<string, number | null | undefined>;
  const name = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const start = Date.parse(from + "T00:00:00Z");
  const list = Array.from({ length: days }, (_, index) => {
    const date = new Date(start + index * DAY);
    return {
      id: date.toISOString().slice(0, 10),
      label: name.format(date),
      weekend: date.getUTCDay() % 6 === 0,
    };
  });
  const shared = {
    type: "duration",
    align: "right",
    aggregate: "sum",
    searchable: false,
    filter: false,
  } as const;
  const text = (minutes: number | null | undefined) =>
    minutes == null ? "" : formatDuration(minutes);

  const columns = list.map(({ id, label, weekend }): Column<T> => ({
    ...shared,
    id,
    label,
    group,
    value: (row) => hours(row)[id] ?? null,
    update: (value, row) =>
      ({ [key]: { ...hours(row), [id]: value } }) as Partial<T>,
    exportValue: (row) => text(hours(row)[id]),
    editable,
    details: details?.(id),
    validate: (value) => Number(value) > 1440 && "A day has at most 24 hours",
    target: weekend ? undefined : target,
    tone: weekend ? "muted" : undefined,
    minWidth: 72,
    // The days belong together, in order.
    sortable: false,
    hideable: false,
    pinnable: false,
  }));
  if (total === false) return columns;

  const sum = (row: T) =>
    list.reduce((minutes, { id }) => minutes + (hours(row)[id] ?? 0), 0);
  return [
    ...columns,
    {
      ...shared,
      id: "total",
      label: total,
      value: sum,
      exportValue: (row) => text(sum(row)),
      target: target && target * list.filter((day) => !day.weekend).length,
      pinned: "right",
      hideable: false,
    },
  ];
}
