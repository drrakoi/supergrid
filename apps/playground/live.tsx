import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createFeed, type FeedUpdate } from "@supergrid/core";
import {
  Segments,
  Select,
  SuperTable,
  defineColumns,
  type Theme,
} from "@supergrid/react";
import { rustIndex } from "@supergrid/wasm";

import { Shell } from "./Shell";

type Machine = {
  id: number;
  name: string;
  site: string;
  state: string;
  load: number;
  temperature: number;
  trend: readonly number[];
  output: number;
  errors: number;
};

const SITES = ["Aarhus", "Bilbao", "Cork", "Dresden", "Esbo"];
const POINTS = 24;
const stateOf = (temperature: number) =>
  temperature > 84 ? "Hot" : temperature > 74 ? "Warm" : "Normal";
const drift = (value: number, by: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value + (Math.random() - 0.5) * by));

function createMachines(count: number): Machine[] {
  return Array.from({ length: count }, (_, i) => {
    let temperature = 48 + ((i * 37) % 34);
    const trend = Array.from({ length: POINTS }, () => {
      temperature = drift(temperature, 4, 40, 96);
      return temperature;
    });
    return {
      id: i + 1,
      name: "Press " + String(i + 1).padStart(6, "0"),
      site: SITES[i % 5],
      state: stateOf(temperature),
      load: 5 + ((i * 13) % 90),
      temperature,
      trend,
      output: 400 + ((i * 29) % 700),
      errors: i % 17 === 0 ? 3 : 0,
    };
  });
}

let count = 100_000;
const feed = createFeed(createMachines(count), { index: rustIndex() });

const columns = defineColumns<Machine>([
  { key: "name", label: "Machine", pinned: "left" },
  { key: "site", options: SITES, filter: { type: "multi-select" } },
  {
    key: "state",
    type: "badge",
    filter: { type: "multi-select" },
    options: [
      { label: "Normal", value: "Normal", variant: "success" },
      { label: "Warm", value: "Warm", variant: "warning" },
      { label: "Hot", value: "Hot", variant: "danger" },
    ],
  },
  {
    key: "load",
    type: "progress",
    description: "Share of the last minute the machine was busy",
  },
  {
    key: "trend",
    label: "Temperature",
    type: "sparkline",
    sortable: false,
    filter: false,
  },
  {
    key: "temperature",
    label: "Now °C",
    type: "decimal",
    align: "right",
    aggregate: "average",
  },
  {
    key: "output",
    label: "Pieces/min",
    type: "number",
    align: "right",
    aggregate: "average",
  },
  { key: "errors", type: "number", align: "right", aggregate: "sum" },
]);

/** What was sent since the last reading, for the numbers in the toolbar. */
const traffic = { updates: 0 };

/** Change random machines on every frame. */
function simulate(rate: number) {
  let last = performance.now();
  let due = 0;
  let frame = requestAnimationFrame(function step(now) {
    frame = requestAnimationFrame(step);
    // After a pause, such as a hidden tab, go on instead of catching up.
    due += (rate * Math.min(100, now - last)) / 1000;
    last = now;
    const updates: FeedUpdate<Machine>[] = [];
    for (; due >= 1; due--) {
      // A few changes go near the top, where they can be seen.
      const range = Math.random() < 0.01 ? 40 : count;
      const id = 1 + Math.floor(Math.random() * range);
      const row = feed.getRow(id);
      if (!row) continue;
      const temperature = drift(row.temperature, 5, 40, 96);
      const patch: Partial<Machine> = {
        temperature,
        trend: [...row.trend.slice(1), temperature],
        load: drift(row.load, 12, 2, 99),
        output: Math.round(drift(row.output, 30, 0, 1400)),
      };
      const state = stateOf(temperature);
      if (state !== row.state) patch.state = state;
      if (Math.random() < 0.01) patch.errors = row.errors + 1;
      updates.push([id, patch]);
    }
    traffic.updates += updates.length;
    if (updates.length) feed.push(updates);
  });
  return () => cancelAnimationFrame(frame);
}

/** Frames and updates per second, measured in this browser. */
function Meter() {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let since = performance.now();
    let last = since;
    let frames = 0;
    let slowest = 0;
    let frame = requestAnimationFrame(function step(now) {
      frame = requestAnimationFrame(step);
      frames++;
      slowest = Math.max(slowest, now - last);
      last = now;
      if (now - since < 1000 || !box.current) return;
      const seconds = (now - since) / 1000;
      const [fps, delay, updates] = box.current.querySelectorAll("b");
      fps.textContent = String(Math.round(frames / seconds));
      delay.textContent = String(Math.round(slowest));
      updates.textContent = Math.round(
        traffic.updates / seconds,
      ).toLocaleString("en-GB");
      since = now;
      frames = slowest = traffic.updates = 0;
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span className="demo-stats" ref={box}>
      <span>
        <b>–</b> fps
      </span>
      <span>
        <b>–</b> ms slowest
      </span>
      <span>
        <b>–</b> updates/s
      </span>
    </span>
  );
}

const RATES = [
  { value: "0", label: "Pause", icon: "pause" },
  { value: "1000", label: "1,000/s" },
  { value: "10000", label: "10,000/s" },
  { value: "50000", label: "50,000/s" },
] as const;
type Rate = (typeof RATES)[number]["value"];

const SIZES = [1_000, 20_000, 100_000, 300_000].map((size) => ({
  value: String(size),
  label: size.toLocaleString("en-GB") + " rows",
}));

function Live({ theme }: { theme: Theme }) {
  const [rate, setRate] = useState<Rate>("10000");
  const [size, setSize] = useState(String(count));
  useEffect(
    () => (rate === "0" ? undefined : simulate(Number(rate))),
    [rate, size],
  );
  return (
    <SuperTable
      theme={theme}
      data={feed}
      columns={columns}
      highlightChanges={["temperature", "output", "errors"]}
      pagination={false}
      virtualized={{ height: 620 }}
      toolbar={{
        title: "Machines",
        description:
          "Values change on every frame. Order and totals settle once per second.",
        leading: (
          <>
            <Meter />
            <Select
              label="Rows"
              value={size}
              options={SIZES}
              onChange={(next) => {
                count = Number(next);
                feed.set(createMachines(count));
                setSize(next);
              }}
            />
            <Segments
              label="Updates"
              value={rate}
              options={RATES}
              onChange={setRate}
            />
          </>
        ),
        search: { placeholder: "Search machines…", columns: ["name", "site"] },
        view: { columns: true, density: true },
      }}
    />
  );
}

createRoot(document.getElementById("app")!).render(
  <Shell page="live.html" title="Live demo">
    {(theme) => <Live theme={theme} />}
  </Shell>,
);
