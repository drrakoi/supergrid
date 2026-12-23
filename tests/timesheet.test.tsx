import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "@supergrid/core";
import {
  SuperTable,
  TEXTS,
  dayColumns,
  defineColumns,
  useTable,
} from "@supergrid/react";

describe("durations", () => {
  it("reads the ways people write time", () => {
    for (const [text, minutes] of [
      ["7:30", 450],
      ["7.5", 450],
      ["7,5", 450],
      ["7h 30m", 450],
      ["45m", 45],
      ["8", 480],
    ] as const)
      expect(parseDuration(text), text).toBe(minutes);
  });

  it("writes hours and minutes", () => {
    expect([0, 5, 450, 6000].map(formatDuration)).toEqual([
      "0:00",
      "0:05",
      "7:30",
      "100:00",
    ]);
  });
});

describe("day columns", () => {
  type Line = { id: number; hours: Record<string, number | null> };
  const line: Line = { id: 1, hours: { "2026-12-31": 60, "2027-01-01": 90 } };
  const columns = dayColumns<Line>({
    key: "hours",
    from: "2026-12-28",
    target: 480,
  });

  it("covers a week across the new year, and a total", () => {
    expect(columns.map((column) => "id" in column && column.id)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
      "total",
    ]);
    // Weekends have no target, so a week expects five days.
    expect(columns.map((column) => column.target)).toEqual([
      480,
      480,
      480,
      480,
      480,
      undefined,
      undefined,
      2400,
    ]);
  });

  it("writes back one day and keeps the others", () => {
    const day = columns[0] as {
      update(value: unknown, row: Line): Partial<Line>;
    };
    expect(day.update(30, line)).toEqual({
      hours: { ...line.hours, "2026-12-28": 30 },
    });
  });
});

describe("integration", () => {
  type Order = { id: number; name: string };
  const data: Order[] = [
    { id: 1, name: "First" },
    { id: 2, name: "Second" },
  ];
  const columns = defineColumns<Order>([{ key: "name", type: "text" }]);

  it("translates from a dictionary or a function", () => {
    const html = (labels: object | ((text: string) => string)) =>
      renderToStaticMarkup(
        <SuperTable data={data} columns={columns} labels={labels} />,
      );
    expect(html({ "Search…": "Kërko…" })).toContain("Kërko…");
    expect(html((text) => text.toUpperCase())).toContain("SEARCH…");
    expect(new Set(TEXTS).size).toBe(TEXTS.length);
  });

  it("renders the headless hook on the server", () => {
    function List() {
      const table = useTable<Order>({ data, columns });
      return table.rows.map((row) => <p key={row.id}>{row.data.name}</p>);
    }
    expect(renderToString(<List />)).toContain("Second");
  });
});
