import type { createFormatters } from "./formatters.js";
import {
  Avatar,
  Badge,
  Button,
  Progress,
  Checkbox,
  Switch,
} from "./ui/foundation.js";
import type { ReactNode } from "react";
import type { Column, ColumnType } from "./types.js";
import type { GridApi } from "@supergrid/core";

export function infer(v: unknown): ColumnType {
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return "number";
  if (
    v instanceof Date ||
    (typeof v === "string" && /^\d{4}-\d\d-\d\d/.test(v))
  )
    return "date";
  if (typeof v === "object" && v) return "json";
  if (typeof v === "string" && /^https?:\/\//.test(v)) return "url";
  if (typeof v === "string" && /^\S+@\S+\.\S+$/.test(v)) return "email";
  return "text";
}

export function display<T extends object>(
  c: Column<T>,
  row: T,
  value: unknown,
  grid: GridApi<T>,
  formatters: ReturnType<typeof createFormatters>,
): ReactNode {
  if (c.render) return c.render({ row, value: value as never, grid });
  if (typeof c.format === "function") return c.format(value, row);
  if (value == null) return "—";
  const s = String(value);
  const n = Number(value);
  const type = c.type ?? infer(value);
  const avatar = (url: string) => <Avatar src={url} />;
  switch (type) {
    case "user":
      return (
        <span className="sg-person">
          {c.avatar && row[c.avatar] ? (
            avatar(String(row[c.avatar]))
          ) : (
            <Avatar name={s} />
          )}
          <span>
            {s}
            {c.subtitle && <small>{String(row[c.subtitle] ?? "")}</small>}
          </span>
        </span>
      );
    case "avatar":
    case "image":
      return avatar(s);
    case "avatar-group":
      return (
        Array.isArray(value) &&
        value.map((url, i) => <span key={i}>{avatar(String(url))}</span>)
      );
    case "badge":
    case "indicator":
    case "tag":
      return <Badge variant={c.variants?.[s] ?? s.toLowerCase()}>{s}</Badge>;
    case "color":
      return <span style={{ color: s }}>● {s}</span>;
    case "number":
    case "decimal":
    case "currency":
    case "percentage":
      return formatters.number(value, type, c.currency);
    case "date":
    case "datetime":
    case "time":
    case "relative":
      return formatters.date(value, type, c.format);
    case "email":
    case "phone":
      return <a href={(type === "phone" ? "tel:" : "mailto:") + s}>{s}</a>;
    case "attachment":
    case "file":
    case "url":
    case "link":
      return /^(https?:\/\/|\/)/i.test(s) ? <a href={s}>{s}</a> : s;
    case "boolean":
      return value ? "✓ Yes" : "No";
    case "switch":
      return (
        <Switch
          aria-label={c.label ?? c.key ?? "Value"}
          checked={!!value}
          readOnly
        />
      );
    case "checkbox":
      return (
        <Checkbox
          aria-label={c.label ?? c.key ?? "Value"}
          checked={!!value}
          readOnly
        />
      );
    case "progress":
      return <Progress value={n} />;
    case "rating":
      return "★".repeat(Math.min(10, Math.max(0, n)));
    case "trend":
      return (n < 0 ? "↘ " : "↗ ") + s;
    case "sparkline":
      if (Array.isArray(value) && value.length > 1) {
        const min = Math.min(...value);
        const span = Math.max(...value) - min || 1;

        return (
          <svg width="92" height="26">
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              points={value
                .map(
                  (v, i) =>
                    (i * 90) / (value.length - 1) +
                    "," +
                    (24 - (22 * (v - min)) / span),
                )
                .join(" ")}
            />
          </svg>
        );
      }
      return s;
    case "json":
    case "code":
      return <code>{type === "json" ? JSON.stringify(value) : s}</code>;
    case "button":
      return <Button onClick={() => c.onClick?.(row)}>{s}</Button>;
    default:
      return s;
  }
}
