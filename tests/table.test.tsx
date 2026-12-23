import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GridProvider, SuperTable, defineColumns } from "@supergrid/react";
import {
  columnTypes,
  createFields,
  createSearch,
} from "../packages/react/src/config/fields.js";
import {
  editorKind,
  fromDraft,
  toDraft,
} from "../packages/react/src/components/editors/values.js";

type User = {
  id: number;
  name: string;
  email: string;
  status: string;
  balance: number;
  joined: string;
  active: boolean;
  scores: number[];
};

const user: User = {
  id: 1,
  name: "Ada",
  email: "ada@example.com",
  status: "on",
  balance: 5,
  joined: "2026-01-20",
  active: true,
  scores: [1, 2],
};
const columns = defineColumns<User>([
  { key: "name", type: "user", subtitle: "email", searchable: true },
  {
    key: "status",
    type: "badge",
    options: [{ label: "Enabled", value: "on", variant: "success" }],
  },
  { key: "balance", type: "currency" },
  { key: "joined" },
  { key: "active" },
  { key: "scores", type: "sparkline" },
]);
const fields = createFields(columns, columnTypes(columns, user));
const field = (id: string) => fields.find((item) => item.id === id)!;

describe("column definitions", () => {
  test("decide how each column filters", () => {
    expect(fields.map((item) => item.filter?.type)).toEqual([
      "text",
      "multi-select",
      "range",
      "date-range",
      "boolean",
      undefined,
    ]);
    expect(field("joined").kind).toBe("date");
  });

  test("decide what is searched", () => {
    expect(createSearch(fields, undefined).keys).toEqual(["name", "email"]);
    expect(createSearch(fields, ["status"]).keys).toEqual(["status"]);
  });

  test("label values and choose badge tones", () => {
    const html = renderToStaticMarkup(
      <SuperTable data={[user]} columns={columns} />,
    );
    expect(html).toContain('data-tone="success"');
    expect(html).toContain("Enabled");
  });
});

describe("cell editors", () => {
  test("follow the column and skip values without a text form", () => {
    expect(editorKind(field("status"), "on")).toBe("options");
    expect(editorKind(field("balance"), 5)).toBe("number");
    expect(editorKind(field("joined"), user.joined)).toBe("date");
    expect(editorKind(field("scores"), user.scores)).toBeUndefined();
  });

  test("keep the type of the original value", () => {
    const balance = field("balance");
    expect(fromDraft("number", "12.5", balance, 5)).toEqual({ value: 12.5 });
    expect(fromDraft("number", "", balance, 5)).toEqual({ value: null });
    expect(fromDraft("number", "x", balance, 5)).toHaveProperty("error");

    const joined = field("joined");
    expect(fromDraft("date", "2026-02-01", joined, user.joined)).toEqual({
      value: "2026-02-01",
    });
    const stamp = new Date(2026, 0, 31, 15, 45);
    expect(toDraft("date", stamp.toISOString())).toBe("2026-01-31");
    expect(
      fromDraft("date", "2026-02-28", joined, stamp.toISOString()),
    ).toEqual({ value: new Date(2026, 1, 28, 15, 45).toISOString() });
  });
});

describe("table states on the server", () => {
  const render = (props: Partial<Parameters<typeof SuperTable<User>>[0]>) =>
    renderToStaticMarkup(<SuperTable data={[]} columns={columns} {...props} />);

  test("cover loading, empty and error", () => {
    expect(render({ loading: true })).toContain("sg-skeleton-row");
    expect(render({})).toContain("No data yet");
    expect(render({ error: "x" })).toContain("Unable to load data");
  });

  test("keep rows on screen during updates and failed refreshes", () => {
    const fetching = render({ data: [user], fetching: true });
    expect(fetching).toContain("Updating…");
    expect(fetching).toContain("Ada");
    const failed = render({ data: [user], error: "x" });
    expect(failed).toContain("out of date");
    expect(failed).toContain("Ada");
  });

  test("a row count switches to server pagination", () => {
    const html = render({ data: [user], pagination: { rowCount: 95 } });
    expect(html).toContain("95 rows");
    expect(html).toContain("Page 1 of 10");
  });
});

test("provider settings reach the table and props win", () => {
  const html = renderToStaticMarkup(
    <GridProvider config={{ theme: "dark", density: "compact" }}>
      <SuperTable data={[user]} density="comfortable" />
    </GridProvider>,
  );
  expect(html).toContain("sg-grid dark comfortable");
});
