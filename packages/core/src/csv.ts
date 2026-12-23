function escapeCell(value: unknown) {
  const text = String(value ?? "");
  // Prefix formula-like text so spreadsheets do not evaluate it.
  const prefix =
    typeof value === "string" && /^\s*[=+@-]/.test(text) ? "'" : "";
  return `"${prefix}${text.replaceAll('"', '""')}"`;
}

export function csv(records: Record<string, unknown>[], keys: string[]) {
  const line = (cells: unknown[]) => cells.map(escapeCell).join(",");
  const lines = records.map((record) => line(keys.map((key) => record[key])));
  return [line(keys), ...lines].join("\r\n");
}
