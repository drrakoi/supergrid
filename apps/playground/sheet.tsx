import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Person } from "@supergrid/core";
import {
  Segments,
  SuperTable,
  defineColumns,
  useGrid,
  useRoom,
  type Theme,
} from "@supergrid/react";

import { createHub, inviteTeammates } from "./team";
import { Shell } from "./Shell";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun"] as const;
type Month = (typeof MONTHS)[number];
type Plan = {
  id: number;
  item: string;
  area: string;
  stage: string;
  start: string;
  approver: string | null;
} & Record<Month, number | null>;

const AREAS = ["Brand", "Events", "Field", "Research", "Web"];
const ITEMS = [
  "Spring launch",
  "Partner summit",
  "Pricing study",
  "Store refresh",
  "Newsletter",
  "Product tour",
  "Trade fair",
  "Customer panel",
];
const plans: Plan[] = Array.from({ length: 48 }, (_, i) => ({
  id: i + 1,
  item: ITEMS[i % 8] + (i > 7 ? " " + (Math.floor(i / 8) + 1) : ""),
  area: AREAS[(i * 3) % 5],
  stage: ["Idea", "Planned", "Running"][i % 3],
  start: new Date(Date.UTC(2027, i % 6, 1 + ((i * 5) % 27)))
    .toISOString()
    .slice(0, 10),
  approver: null,
  ...(Object.fromEntries(
    MONTHS.map((month, m) => [
      month,
      (i + m) % 5 === 4 ? null : 500 * (3 + ((i * 7 + m * 3) % 22)),
    ]),
  ) as Record<Month, number | null>),
}));

const columns = defineColumns<Plan>([
  { key: "item", label: "Activity", pinned: "left", minWidth: 170 },
  { key: "area", options: AREAS, filter: { type: "multi-select" } },
  {
    key: "stage",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      { label: "Idea", value: "Idea" },
      { label: "Planned", value: "Planned", variant: "info" },
      { label: "Running", value: "Running", variant: "success" },
    ],
  },
  { key: "start", label: "Starts", type: "date" },
  ...MONTHS.map((key) => ({
    key,
    type: "currency" as const,
    currency: "EUR",
    align: "right" as const,
    group: "Budget 2027",
    aggregate: "sum" as const,
    minWidth: 104,
    validate: (value: unknown) =>
      Number(value) < 0 && "A budget cannot be negative",
  })),
  {
    id: "total",
    label: "Half year",
    type: "currency",
    currency: "EUR",
    align: "right",
    aggregate: "sum",
    pinned: "right",
    value: (plan) => MONTHS.reduce((sum, month) => sum + (plan[month] ?? 0), 0),
  },
  {
    key: "approver",
    description: "Filled in once finance has approved the plan",
    editable: false,
  },
]);

function whoAmI(): Person {
  let id = Math.random().toString(16).slice(2, 10).padEnd(8, "0");
  try {
    id = sessionStorage.getItem("supergrid-guest") ?? id;
    sessionStorage.setItem("supergrid-guest", id);
  } catch {
    // Storage may be disabled.
  }
  const number = (parseInt(id.slice(0, 4), 16) % 89) + 10;
  return { id, name: "Guest " + number, color: "#1d4ed8" };
}

const connect = createHub("supergrid-sheet");
const me = whoAmI();
const solo = new URLSearchParams(location.search).has("solo");

function Sheet({ theme }: { theme: Theme }) {
  const grid = useGrid<Plan>();
  const channel = useMemo(connect, []);
  const room = useRoom(grid, channel, me);
  const [team, setTeam] = useState<"on" | "off">(solo ? "off" : "on");

  useEffect(
    () => (team === "on" ? inviteTeammates(connect, 14, MONTHS) : undefined),
    [team],
  );

  return (
    <SuperTable
      grid={grid}
      room={room}
      theme={theme}
      data={plans}
      columns={columns}
      ranges
      editable
      resizable
      emptyColumns="fold"
      pagination={false}
      virtualized={{ height: 560 }}
      toolbar={{
        title: "Budget plan",
        description: "Open a second tab to edit together.",
        leading: (
          <Segments
            label="Teammates"
            value={team}
            options={[
              { value: "on", label: "With teammates", icon: "people" },
              { value: "off", label: "Alone" },
            ]}
            onChange={setTeam}
          />
        ),
        search: { placeholder: "Search activities…" },
        view: { columns: true, density: true, pinning: true, grouping: true },
        export: { formats: ["csv"] },
        actions: [
          { label: "Undo", icon: "undo", onClick: () => grid.undo() },
          { label: "Redo", icon: "redo", onClick: () => grid.redo() },
        ],
      }}
    />
  );
}

createRoot(document.getElementById("app")!).render(
  <Shell page="sheet.html" title="Sheet demo">
    {(theme) => <Sheet theme={theme} />}
  </Shell>,
);
