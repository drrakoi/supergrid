import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Id } from "@supergrid/core";
import {
  SuperTable,
  dayColumns,
  defineColumns,
  type Theme,
} from "@supergrid/react";

import { Entries, createEntries, hoursOf, type Entry } from "./Entries";
import { Shell } from "./Shell";

type Status = "Draft" | "Submitted" | "Approved";
type Line = {
  id: number;
  person: string;
  project: string;
  task: string;
  billable: boolean;
  /** Minutes by day. */
  hours: Record<string, number | null>;
  /** Approval by the first day of a week. */
  status: Record<string, Status>;
};
const DAY = 86_400_000;
const WEEKS = ["2026-12-07", "2026-12-14", "2026-12-21"];
const day = (from: string, offset: number) =>
  new Date(Date.parse(from) + offset * DAY).toISOString().slice(0, 10);
const weekNumber = (from: string) =>
  Math.ceil(
    ((Date.parse(day(from, 3)) - Date.UTC(Number(from.slice(0, 4)), 0, 1)) /
      DAY +
      1) /
      7,
  );

const TEAM: [person: string, ...lines: [project: string, task: string][]][] = [
  [
    "Ava Patel",
    ["Atlas", "Discovery"],
    ["Atlas", "Workshops"],
    ["Internal", "Hiring"],
  ],
  [
    "Miles Chen",
    ["Harbor", "API"],
    ["Harbor", "Migration"],
    ["Atlas", "Support"],
  ],
  ["Sofia Rossi", ["Beacon", "Design system"], ["Beacon", "Research"]],
  [
    "Noah Kim",
    ["Harbor", "Testing"],
    ["Beacon", "Testing"],
    ["Internal", "Training"],
  ],
  ["Elena Cruz", ["Atlas", "Delivery"], ["Harbor", "Planning"]],
];

const initialLines: Line[] = TEAM.flatMap(([person, ...lines], team) =>
  lines.map(([project, task], index) => {
    const seed = team * 7 + index * 3;
    const hours: Line["hours"] = {};
    WEEKS.forEach((from, week) => {
      // The current week is filled in up to Wednesday.
      const last = week === 2 ? 3 : 5;
      for (let i = 0; i < last; i++) {
        const share = index === 0 ? 270 : lines.length > 2 ? 105 : 210;
        const minutes = share + (((seed + i * 5 + week) % 5) - 2) * 15;
        if ((seed + i + week) % 6 !== 5) hours[day(from, i)] = minutes;
      }
      if (seed % 7 === 0 && week < 2) hours[day(from, 5)] = 120;
    });
    return {
      id: team * 10 + index + 1,
      person,
      project,
      task,
      billable: project !== "Internal",
      hours,
      status: {
        [WEEKS[0]]: "Approved",
        [WEEKS[1]]: team % 2 ? "Submitted" : "Approved",
        [WEEKS[2]]: "Draft",
      },
    };
  }),
);

function Timesheet({ theme }: { theme: Theme }) {
  const [lines, setLines] = useState(initialLines);
  const [entries, setEntries] = useState(() =>
    Object.fromEntries(
      initialLines.map((line) => [line.id, createEntries(line)]),
    ),
  );
  const [week, setWeek] = useState(2);
  const from = WEEKS[week];
  const statusOf = (line: Line) => line.status[from];

  /** The clock times of a line, for one day or the whole week. */
  const entriesTable = useMemo(() => {
    function save(line: Line, changed: readonly Entry[]) {
      const byId = new Map(changed.map((entry) => [entry.id, entry]));
      setEntries((all) => {
        const next = all[line.id].map((entry) => byId.get(entry.id) ?? entry);
        const known = new Set(next.map((entry) => entry.id));
        next.push(...changed.filter((entry) => !known.has(entry.id)));
        return { ...all, [line.id]: next };
      });
      setLines((all) =>
        all.map((item) => {
          if (item.id !== line.id) return item;
          const next = entries[line.id].map(
            (entry) => byId.get(entry.id) ?? entry,
          );
          const known = new Set(next.map((entry) => entry.id));
          next.push(...changed.filter((entry) => !known.has(entry.id)));
          const hours = { ...item.hours };
          for (const date of new Set(changed.map((entry) => entry.day)))
            hours[date] = hoursOf(next, date);
          return { ...item, hours };
        }),
      );
    }
    return (first: string, days: number) =>
      Entries<Line>({
        entries: (line) => entries[line.id],
        locked: (line) => line.status[from] === "Approved",
        label: (line) => "Clock times for " + line.task,
        save,
        first,
        days,
      });
  }, [entries, from]);

  const columns = useMemo(
    () => [
      ...defineColumns<Line>([
        { key: "person", options: TEAM.map(([name]) => name) },
        {
          key: "task",
          label: "Work",
          type: "user",
          subtitle: "project",
          pinned: "left",
          hideable: false,
          editable: false,
        },
        {
          key: "project",
          options: ["Atlas", "Beacon", "Harbor", "Internal"],
          filter: { type: "multi-select", faceted: true },
        },
        {
          id: "status",
          label: "Status",
          type: "badge",
          value: (line) => line.status[from],
          filter: { type: "multi-select", faceted: true },
          options: [
            { label: "Draft", value: "Draft" },
            { label: "Submitted", value: "Submitted", variant: "info" },
            { label: "Approved", value: "Approved", variant: "success" },
          ],
        },
      ]),
      ...dayColumns<Line>({
        key: "hours",
        from,
        group: "Week " + weekNumber(from),
        target: 480,
        // Approved time is locked.
        editable: (line) =>
          line.status[from] !== "Approved" || "Approved time is locked",
        details: (date) => ({
          label: new Intl.DateTimeFormat("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(Date.parse(date)),
          icon: "clock",
          table: entriesTable(date, 1),
        }),
      }),
    ],
    [from, entriesTable],
  );

  const details = useMemo(
    () => [
      { label: "Clock times", icon: "clock", table: entriesTable(from, 7) },
      {
        label: "Activity",
        icon: "info",
        render: (line: Line) => (
          <ul className="demo-activity">
            <li>
              <b>{line.person}</b> started this week on {line.task}
            </li>
            <li>
              Status is <b>{line.status[from].toLowerCase()}</b>
            </li>
          </ul>
        ),
      },
    ],
    [from, entriesTable],
  );

  function setStatus(ids: readonly Id[], status: Status) {
    const chosen = new Set(ids);
    setLines((previous) =>
      previous.map((line) =>
        chosen.has(line.id)
          ? { ...line, status: { ...line.status, [from]: status } }
          : line,
      ),
    );
  }

  /** Fill empty days from the week before. Entered time stays. */
  function copyLastWeek() {
    setEntries((all) =>
      Object.fromEntries(
        Object.entries(all).map(([id, list]) => {
          const line = lines.find((item) => item.id === Number(id))!;
          if (statusOf(line) === "Approved") return [id, list];
          const added = list.flatMap((entry) => {
            const date = day(entry.day, 7);
            return entry.day >= day(from, -7) &&
              entry.day < from &&
              line.hours[date] == null
              ? [{ ...entry, id: date + "/1", day: date }]
              : [];
          });
          return [id, [...list, ...added]];
        }),
      ),
    );
    setLines((previous) =>
      previous.map((line) => {
        if (statusOf(line) === "Approved") return line;
        const hours = { ...line.hours };
        for (let i = 0; i < 7; i++)
          hours[day(from, i)] ??= line.hours[day(from, i - 7)] ?? null;
        return { ...line, hours };
      }),
    );
  }

  const range = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <SuperTable<Line, Entry>
      theme={theme}
      density="auto"
      data={lines}
      columns={columns}
      initialState={{ groupBy: "person", hidden: ["person", "project"] }}
      toolbar={{
        title: "Timesheet",
        leading: (
          <div className="demo-week" role="group" aria-label="Week">
            <button
              type="button"
              disabled={!week}
              onClick={() => setWeek(week - 1)}
            >
              Previous week
            </button>
            <span aria-live="polite">
              {range.format(Date.parse(from))} –{" "}
              {range.format(Date.parse(day(from, 6)))}
            </span>
            <button
              type="button"
              disabled={week === WEEKS.length - 1}
              onClick={() => setWeek(week + 1)}
            >
              Next week
            </button>
          </div>
        ),
        search: { placeholder: "Search work…", columns: ["task", "project"] },
        filters: { columns: ["project", "status"] },
        view: { columns: true, density: true, pinning: true, grouping: true },
        export: { formats: ["csv"] },
        actions: [
          {
            label: "Copy last week",
            icon: "copy",
            disabled: () => !week,
            onClick: copyLastWeek,
          },
        ],
      }}
      selection
      pagination={false}
      editable={{
        onSave: (line) =>
          setLines((previous) =>
            previous.map((item) => (item.id === line.id ? line : item)),
          ),
      }}
      bulkActions={[
        {
          label: "Submit",
          onClick: (_rows, { ids, grid }) => {
            setStatus(ids, "Submitted");
            grid.clearSelection();
          },
        },
        {
          label: "Approve",
          onClick: (_rows, { ids, grid }) => {
            setStatus(ids, "Approved");
            grid.clearSelection();
          },
        },
      ]}
      details={details}
    />
  );
}

createRoot(document.getElementById("app")!).render(
  <Shell page="timesheet.html" title="Timesheet demo">
    {(theme) => <Timesheet theme={theme} />}
  </Shell>,
);
