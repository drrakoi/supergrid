import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Grid } from "@supergrid/react";
import { createFormatters } from "../packages/react/src/formatters.js";

test("formats calendar dates without shifting days", () => {
  const f = createFormatters("en-US");
  expect(f.date("2024-02-29", "date", "dd MMM yyyy")).toBe("29 Feb 2024");
  expect(f.date("2024-02-29", "datetime", "yyyy-MM-dd HH:mm:ss")).toBe(
    "2024-02-29 00:00:00",
  );
  expect(f.date("2025-02-29", "date", "dd MMM yyyy")).toBe("2025-02-29");
  expect(f.date("invalid", "date")).toBe("invalid");
  expect(
    f.date(new Date(2025, 0, 1, 9, 5, 3).getTime(), "time", "HH:mm:ss"),
  ).toBe("09:05:03");
});

test("formats numbers using locale and column currency", () => {
  const f = createFormatters("en-US", "EUR");
  expect(f.number(1234, "currency")).toBe("€1,234.00");
  expect(f.number(1234, "currency", "USD")).toBe("$1,234.00");
  expect(f.number(0.4, "percentage")).toBe("40%");
  expect(f.number(1, "decimal")).toBe("1.00");
  expect(f.number("unknown", "number")).toBe("unknown");
  expect(f.number(5, "currency", "invalid")).toBe("5");
});

test("respects render and callback precedence in server-rendered cells", () => {
  const html = renderToStaticMarkup(
    <Grid
      data={[{ a: "2026-01-20", b: 2, c: 3 }]}
      columns={[
        { key: "a", type: "date", format: "dd MMM yyyy" },
        { key: "b", format: (value, row) => "custom " + value + " " + row.c },
        {
          key: "c",
          format: () => "ignored",
          render: ({ value }) => "rendered " + value,
        },
      ]}
    />,
  );
  expect(html).toContain("20 Jan 2026");
  expect(html).toContain("custom 2 3");
  expect(html).toContain("rendered 3");
  expect(html).not.toContain("ignored");
});
