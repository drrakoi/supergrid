import { formatDuration } from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import type { createFormatters } from "../../formatters.js";

/** Writes a value into an element that `display` has drawn before. */
export type Painter = (element: HTMLElement, value: unknown) => void;

type Formatters = ReturnType<typeof createFormatters>;

const TEXTS = new Set([
  "text",
  "number",
  "decimal",
  "currency",
  "percentage",
  "duration",
  "date",
  "datetime",
  "time",
  "relative",
]);

/** Types whose whole display is one text. */
export function textOf<T extends object>(
  { column, type }: Pick<GridField<T>, "column" | "type">,
  value: unknown,
  formatters: Formatters,
): string {
  if (value == null) return "—";
  switch (type) {
    case "number":
    case "decimal":
    case "currency":
    case "percentage":
      return formatters.number(value, type, column.currency);
    case "duration":
      return Number.isFinite(Number(value))
        ? formatDuration(Number(value))
        : String(value);
    case "date":
    case "datetime":
    case "time":
    case "relative":
      return formatters.date(
        value,
        type,
        typeof column.format === "string" ? column.format : undefined,
      );
    default:
      return String(value);
  }
}

export const share = (value: unknown) =>
  Math.max(0, Math.min(100, Number(value) || 0));

const WIDTH = 92;
const HEIGHT = 20;

/** The line of a sparkline, the area below it and where it is heading. */
export function sparkline(values: readonly number[]) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, i) => {
    const x = (i * (WIDTH - 4)) / (values.length - 1) + 2;
    const y = HEIGHT - 3 - ((HEIGHT - 6) * (value - low)) / span;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return {
    line: "M" + points.join("L"),
    area: `M2,${HEIGHT}L${points.join("L")}L${WIDTH - 2},${HEIGHT}Z`,
    trend: values.at(-1)! >= values[0] ? "up" : "down",
    width: WIDTH,
    height: HEIGHT,
  };
}

const isSeries = (value: unknown): value is readonly number[] =>
  Array.isArray(value) && value.length > 1;

/** How to update a cell in place, or undefined if React has to render it. */
export function painterOf<T extends object>(
  field: GridField<T>,
  formatters: Formatters,
): Painter | undefined {
  const { column, type } = field;
  if (column.render || typeof column.format === "function") return undefined;
  if (TEXTS.has(type))
    return (element, value) => {
      const text = textOf(field, value, formatters);
      const { firstChild } = element;
      if (firstChild?.nodeType === Node.TEXT_NODE) firstChild.nodeValue = text;
      else element.textContent = text;
    };
  if (type === "progress")
    return (element, value) => {
      const bar = element.querySelector<HTMLElement>(".sg-meter");
      if (!bar) return;
      const part = share(value);
      bar.style.setProperty("--sg-share", String(part / 100));
      bar.setAttribute("aria-valuenow", String(Math.round(part)));
      bar.lastElementChild!.textContent = Math.round(part) + "%";
    };
  if (type === "sparkline")
    return (element, value) => {
      const [area, line] = element.querySelectorAll("path");
      if (!line || !isSeries(value)) return;
      const shape = sparkline(value);
      area.setAttribute("d", shape.area);
      line.setAttribute("d", shape.line);
      element.querySelector("svg")!.dataset.trend = shape.trend;
    };
  return undefined;
}
