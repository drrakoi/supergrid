import {
  calendarDay,
  formatDuration,
  parseDuration,
  parseTime,
} from "@supergrid/core";
import type { Text } from "../../labels.js";
import type { GridField } from "../../config/fields.js";

type AnyField = Pick<GridField<never>, "options" | "type">;
export type EditorKind =
  "options" | "number" | "duration" | "time" | "date" | "text";

const NUMBERS = ["number", "decimal", "currency", "percentage", "progress"];

/** Pick an editor, or undefined when the value has no safe text form. */
export function editorKind(
  field: AnyField,
  value: unknown,
): EditorKind | undefined {
  if (Array.isArray(value)) return undefined;
  if (typeof value === "object" && value && !(value instanceof Date))
    return undefined;
  if (field.options || typeof value === "boolean") return "options";
  if (field.type === "duration") return "duration";
  if (field.type === "time" && !(value instanceof Date)) return "time";
  if (typeof value === "number" || NUMBERS.includes(field.type))
    return field.type === "date" || field.type === "datetime"
      ? "date"
      : "number";
  if (field.type === "date") return "date";
  return value instanceof Date ? "date" : "text";
}

/** The text an editor starts with. */
export function toDraft(kind: EditorKind, value: unknown) {
  if (value == null) return "";
  if (kind === "duration") return formatDuration(Number(value));
  return kind === "date" ? (calendarDay(value) ?? "") : String(value);
}

/** Write a calendar day back in the same representation the row uses. */
function changeDay(day: string, original: unknown) {
  if (
    original == null ||
    (typeof original === "string" && /^\d{4}-\d{2}-\d{2}$/.test(original))
  )
    return day;
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(original as string | number | Date);
  if (Number.isNaN(+next)) return day;
  next.setFullYear(year, month - 1, date);
  if (original instanceof Date) return next;
  return typeof original === "number" ? +next : next.toISOString();
}

export function fromDraft(
  kind: EditorKind,
  draft: string,
  field: AnyField,
  original: unknown,
): { value: unknown } | { error: Text } {
  switch (kind) {
    case "options": {
      const option = field.options?.find(
        (item) => String(item.value) === draft,
      );
      if (option) return { value: option.value };
      return {
        value: typeof original === "boolean" ? draft === "true" : draft,
      };
    }
    case "number": {
      if (!draft.trim()) return { value: null };
      const value = Number(draft);
      return Number.isFinite(value) ? { value } : { error: "Enter a number" };
    }
    case "duration": {
      if (!draft.trim()) return { value: null };
      const value = parseDuration(draft);
      return value === undefined
        ? { error: "Enter a time such as 7:30" }
        : { value };
    }
    case "time": {
      if (!draft.trim()) return { value: null };
      const value = parseTime(draft);
      return value === undefined
        ? { error: "Enter a time such as 8:15" }
        : { value };
    }
    case "date":
      return { value: draft ? changeDay(draft, original) : null };
    default:
      return { value: draft };
  }
}
