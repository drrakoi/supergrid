import type { createFormatters } from "../../formatters.js";
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  Switch,
} from "../primitives/foundation.js";
import type { CSSProperties, ReactNode } from "react";
import { infer, type GridField } from "../../config/fields.js";
import type { GridApi } from "@supergrid/core";
import { share, sparkline, textOf } from "./paint.js";

export function display<T extends object>(
  { column: c, options }: GridField<T>,
  row: T,
  value: unknown,
  grid: GridApi<T>,
  formatters: ReturnType<typeof createFormatters>,
): ReactNode {
  if (c.render) return c.render({ row, value: value as never, grid });
  if (typeof c.format === "function") return c.format(value, row);
  if (value == null) return <span className="sg-missing">—</span>;
  const s = String(value);
  const n = Number(value);
  const type = c.type ?? infer(value);
  const avatar = (url: string) => <Avatar src={url} />;
  switch (type) {
    case "user":
      return (
        <span className="sg-person">
          {typeof c.avatar === "string" && row[c.avatar]
            ? avatar(String(row[c.avatar]))
            : c.avatar && <Avatar name={s} />}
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
    case "select": {
      const option = options?.find((item) => String(item.value) === s);
      const text = option?.label ?? s;
      const variant = option?.variant ?? c.variants?.[s];
      if (type === "select" && !variant) return text;
      return (
        <Badge variant={variant ?? s.toLowerCase()} icon={option?.icon}>
          {text}
        </Badge>
      );
    }
    case "color":
      return <span style={{ color: s }}>● {s}</span>;
    case "number":
    case "decimal":
    case "currency":
    case "percentage":
    case "duration":
    case "date":
    case "datetime":
    case "time":
    case "relative":
      return textOf({ column: c, type }, value, formatters);
    case "email":
    case "phone":
      return <a href={(type === "phone" ? "tel:" : "mailto:") + s}>{s}</a>;
    case "attachment":
    case "file":
    case "url":
    case "link":
      return /^(https?:\/\/|\/)/i.test(s) ? <a href={s}>{s}</a> : s;
    case "boolean": {
      const label = options?.find((item) => item.value === !!value)?.label;
      return (value ? "✓ " : "") + (label ?? (value ? "Yes" : "No"));
    }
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
      return (
        <span
          className="sg-meter"
          role="progressbar"
          aria-label={c.label ?? c.key ?? "Progress"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share(n))}
          style={{ "--sg-share": share(n) / 100 } as CSSProperties}
        >
          <i />
          <span>{Math.round(share(n))}%</span>
        </span>
      );
    case "rating":
      return "★".repeat(Math.min(10, Math.max(0, n)));
    case "trend":
      return (n < 0 ? "↘ " : "↗ ") + s;
    case "sparkline":
      if (Array.isArray(value) && value.length > 1) {
        const { area, line, trend, width, height } = sparkline(value);
        return (
          <svg
            className="sg-spark"
            width={width}
            height={height}
            data-trend={trend}
            aria-hidden="true"
          >
            <path d={area} />
            <path d={line} />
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
