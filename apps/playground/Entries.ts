import { minutesBetween } from "@supergrid/core";
import { defineColumns, type NestedTable } from "@supergrid/react";

export interface Entry {
  id: string;
  day: string;
  start: string | null;
  end: string | null;
  pause: number | null;
  code: string | null;
  premium: number | null;
  note: string | null;
}

const DAY = 86_400_000;
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const blank = (day: string, number = 1): Entry => ({
  id: day + "/" + number,
  day,
  start: null,
  end: null,
  pause: null,
  code: null,
  premium: null,
  note: null,
});

const worked = ({ start, end, pause }: Entry) =>
  start && end ? Math.max(0, minutesBetween(start, end) - (pause ?? 0)) : null;

export function hoursOf(entries: readonly Entry[], day: string) {
  const times = entries
    .filter((entry) => entry.day === day)
    .flatMap((entry) => worked(entry) ?? []);
  return times.length ? times.reduce((sum, minutes) => sum + minutes) : null;
}

export function createEntries(line: {
  id: number;
  hours: Record<string, number | null>;
}): Entry[] {
  return Object.entries(line.hours).flatMap(([day, minutes]) => {
    if (!minutes) return [];
    const start = 8 * 60 + (line.id % 4) * 15;
    const pause = minutes > 240 ? 30 : 0;
    return [
      {
        ...blank(day),
        start: clock(start),
        end: clock(start + minutes + pause),
        pause,
        code: "Regular",
      },
    ];
  });
}

/** Clock times that are filled in like a form and saved together. */
export function Entries<T extends object>({
  entries,
  locked,
  label,
  save,
  first,
  days,
}: {
  entries: (line: T) => readonly Entry[];
  locked: (line: T) => boolean;
  label: (line: T) => string;
  save: (line: T, changed: readonly Entry[]) => void;
  first: string;
  days: number;
}): NestedTable<T, Entry> {
  const columns = defineColumns<Entry>([
    {
      key: "day",
      type: "date",
      format: "dd MMM",
      editable: false,
      hideable: false,
    },
    {
      key: "start",
      label: "In",
      type: "time",
      description: "Type 815, 8:15 or 8am",
      input: { icon: "in", placeholder: "Start", tone: "success" },
      minWidth: 104,
    },
    {
      key: "end",
      label: "Out",
      type: "time",
      description: "An earlier time counts as the next day",
      input: { icon: "out", placeholder: "End", tone: "danger" },
      minWidth: 104,
    },
    {
      key: "pause",
      label: "Break",
      type: "duration",
      input: { icon: "break", placeholder: "0:00" },
      minWidth: 100,
      validate: (value, entry) =>
        entry.start &&
        entry.end &&
        Number(value) > minutesBetween(entry.start, entry.end) &&
        "Longer than the time worked",
    },
    {
      key: "code",
      label: "Time code",
      options: ["Regular", "Overtime", "Travel", "Sick leave", "Holiday"],
      input: { placeholder: "Choose" },
      minWidth: 132,
    },
    {
      id: "worked",
      label: "Worked",
      type: "duration",
      align: "right",
      aggregate: days > 1 ? "sum" : undefined,
      value: worked,
    },
    {
      key: "premium",
      type: "currency",
      currency: "EUR",
      align: "right",
      editable: false,
      foldable: true,
    },
    { key: "note", input: { placeholder: "Add a note" }, minWidth: 150 },
  ]);

  return {
    ariaLabel: label,
    data: (line) => {
      const list = entries(line);
      const rows = Array.from({ length: days }, (_, i) =>
        new Date(Date.parse(first) + i * DAY).toISOString().slice(0, 10),
      ).flatMap((day) => {
        const known = list.filter((entry) => entry.day === day);
        // Days without an entry are ready to be filled in.
        return known.length ? known : [blank(day)];
      });
      return rows.map((row) => ({ ...row, line }) as Entry);
    },
    columns: columns.map((column) =>
      "input" in column
        ? {
            ...column,
            editable: (entry: Entry) =>
              !locked((entry as Entry & { line: T }).line) ||
              "Approved time is locked",
          }
        : column,
    ),
    toolbar: false,
    columnMenu: false,
    sortable: false,
    pagination: false,
    emptyColumns: "fold",
    selection: days > 1,
    editable: {
      mode: "draft",
      onSaveAll: async (changes) => {
        // Stands in for a request.
        await new Promise((resolve) => setTimeout(resolve, 350));
        const { line } = changes[0].row as Entry & { line: T };
        save(
          line,
          changes.map(({ row }) => row),
        );
      },
    },
    bulkActions: [
      {
        label: "Fill 9 to 5",
        icon: "clock",
        disabled: (rows) =>
          rows.some((row) => locked((row as Entry & { line: T }).line)),
        onClick: (_rows, { ids, grid }) =>
          grid.updateMany(ids, {
            start: "09:00",
            end: "17:00",
            pause: 30,
            code: "Regular",
          }),
      },
      {
        label: "Mark as holiday",
        icon: "tag",
        disabled: (rows) =>
          rows.some((row) => locked((row as Entry & { line: T }).line)),
        onClick: (_rows, { ids, grid }) =>
          grid.updateMany(ids, { code: "Holiday" }),
      },
      {
        label: "Clear times",
        icon: "trash",
        variant: "danger",
        disabled: (rows) =>
          rows.some((row) => locked((row as Entry & { line: T }).line)),
        onClick: (_rows, { ids, grid }) =>
          grid.updateMany(ids, { start: null, end: null, pause: null }),
      },
    ],
  };
}
