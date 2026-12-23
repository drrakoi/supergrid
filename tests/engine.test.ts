import { describe, expect, test, vi } from "vitest";
import {
  arrangeColumns,
  captureView,
  createGrid,
  cycleSort,
  facetCounts,
  initial,
  orderColumns,
  pageCount,
  parseViews,
  processRows,
  selectionStatus,
  type Field,
  type FilterRule,
  type Join,
} from "@supergrid/core";

type Item = {
  name: string;
  status: string | null;
  score: number | null;
  joined: string | null;
  tags: string[];
};

const items: Item[] = [
  {
    name: "Ada",
    status: "Active",
    score: 10,
    joined: "2026-01-10",
    tags: ["a"],
  },
  {
    name: "Bob",
    status: "Pending",
    score: 20,
    joined: "2026-02-10",
    tags: ["a", "b"],
  },
  { name: "Cid", status: "Active", score: null, joined: null, tags: [] },
  { name: "Dee", status: null, score: -5, joined: "2026-03-10", tags: ["b"] },
];
const rows = items.map((data, index) => ({ id: index + 1, data }));
const fields: Field<Item>[] = [
  { id: "name", read: (r) => r.name },
  { id: "status", read: (r) => r.status },
  { id: "score", read: (r) => r.score, kind: "number" },
  { id: "joined", read: (r) => r.joined, kind: "date" },
  { id: "tags", read: (r) => r.tags },
];

const names = (filters: FilterRule[], join: Join = "and") =>
  processRows(rows, fields, { ...initial(), filters, join })
    .map((row) => row.data.name)
    .join("");

describe("filtering", () => {
  const rule = (
    key: string,
    operator: FilterRule["operator"],
    value: unknown = null,
  ) => ({
    key,
    operator,
    value,
  });

  test("matches lists, including columns that hold several values", () => {
    expect(names([rule("status", "in", ["Active", "Pending"])])).toBe(
      "AdaBobCid",
    );
    expect(names([rule("status", "notIn", ["Active"])])).toBe("BobDee");
    expect(names([rule("tags", "in", ["b"])])).toBe("BobDee");
  });

  test("treats ranges as inclusive with optional bounds", () => {
    expect(names([rule("score", "between", [10, 20])])).toBe("AdaBob");
    expect(names([rule("score", "between", [null, 10])])).toBe("AdaDee");
    expect(names([rule("joined", "between", ["2026-02-10", null])])).toBe(
      "BobDee",
    );
  });

  test("never matches missing values in a comparison", () => {
    // Number(null) is 0, which would otherwise be greater than -1.
    expect(names([rule("score", "gt", -1)])).toBe("AdaBob");
    expect(names([rule("score", "lte", 0)])).toBe("Dee");
    expect(names([rule("score", "empty")])).toBe("Cid");
    expect(names([rule("tags", "notEmpty")])).toBe("AdaBobDee");
  });

  test("compares timestamps by local calendar day", () => {
    const at = new Date(2026, 4, 5, 23, 30).toISOString();
    const result = processRows(
      [{ id: 1, data: { at } }],
      [{ id: "at", read: (r) => r.at, kind: "date" }],
      { ...initial(), filters: [rule("at", "equals", "2026-05-05")] },
    );
    expect(result).toHaveLength(1);
  });

  test("combines rules with and or or, and ignores unfinished rules", () => {
    const rules = [rule("status", "in", ["Pending"]), rule("score", "lt", 0)];
    expect(names(rules)).toBe("");
    expect(names(rules, "or")).toBe("BobDee");
    const unfinished = [
      rule("name", "contains", ""),
      rule("status", "in", []),
      rule("score", "between", [null, null]),
    ];
    expect(names(unfinished)).toBe("AdaBobCidDee");
    expect(names([...rules, ...unfinished], "or")).toBe("BobDee");
  });

  test("facet counts ignore the column's own filter but respect the others", () => {
    const query = {
      search: "",
      filters: [rule("status", "in", ["Active"]), rule("score", "gt", 5)],
    };
    const count = (key: string) =>
      Object.fromEntries(facetCounts(rows, fields, fields, query, key));
    expect(count("status")).toEqual({ Active: 1, Pending: 1 });
    expect(count("tags")).toEqual({ a: 1 });
  });
});

test("a column cycles through ascending, descending and unsorted", () => {
  const once = cycleSort([{ key: "a", direction: "asc" }], "b");
  expect(once.map((rule) => rule.key)).toEqual(["a", "b"]);
  const twice = cycleSort(once, "b");
  expect(twice[1].direction).toBe("desc");
  expect(cycleSort(twice, "b")).toEqual([{ key: "a", direction: "asc" }]);
});

test("arranges hidden, reordered and pinned columns", () => {
  const columns = [
    { id: "a" },
    { id: "b", pinned: "left" as const },
    { id: "c" },
    { id: "d" },
  ];
  const arrange = (state: Parameters<typeof arrangeColumns>[1]) =>
    arrangeColumns(columns, state).columns.map((c) => c.id);
  expect(arrange({ hidden: [], order: [], pins: {} })).toEqual([
    "b",
    "a",
    "c",
    "d",
  ]);
  expect(
    arrange({
      hidden: ["c"],
      order: ["d", "gone", "a"],
      pins: { a: "right", b: false },
    }),
  ).toEqual(["d", "b", "a"]);
  expect(orderColumns(["a", "b", "c"], ["c", "gone"])).toEqual(["c", "a", "b"]);
});

test("page counts never drop below one", () => {
  expect(pageCount(0, 10)).toBe(1);
  expect(pageCount(21, 10)).toBe(3);
});

describe("selection", () => {
  function bound() {
    const grid = createGrid<Item>();
    const binding = {
      rows,
      filtered: rows.slice(0, 3),
      visible: rows.slice(0, 2),
      allowed: (row: Item) => row.name !== "Ada",
      single: false,
      export: vi.fn(),
      focus: vi.fn(),
    };
    grid.bind(binding);
    return { grid, binding };
  }

  test("covers the page, the filtered rows or everything", () => {
    const { grid } = bound();
    grid.selectAll("page");
    expect(grid.getState().selected).toEqual([2]);
    grid.selectAll("filtered");
    expect(grid.getState().selected).toEqual([2, 3]);
    grid.selectAll();
    expect(grid.getState().selected).toEqual([2, 3, 4]);
    grid.deselectAll("page");
    expect(grid.getState().selected).toEqual([3, 4]);
  });

  test("keeps rows from pages that have unloaded", () => {
    const { grid, binding } = bound();
    grid.select(2);
    grid.bind({
      ...binding,
      rows: rows.slice(2),
      filtered: undefined,
      visible: undefined,
    });
    grid.select(3);
    expect(grid.getSelectedRows().map((row) => row.name)).toEqual([
      "Bob",
      "Cid",
    ]);
    grid.clearSelection();
    expect(grid.getSelectedRows()).toEqual([]);
  });

  test("summarizes a tri-state checkbox", () => {
    const allowed = (row: Item) => row.name !== "Ada";
    const status = (...ids: number[]) =>
      selectionStatus(rows, new Set(ids), allowed).status;
    expect(status()).toBe("none");
    expect(status(2)).toBe("some");
    expect(status(2, 3, 4)).toBe("all");
    expect(selectionStatus(rows, new Set([1]), () => false).selectable).toBe(0);
  });
});

describe("optimistic updates", () => {
  test("roll back without losing other edits or leaving an undo step", () => {
    const grid = createGrid<Item>();
    grid.update(1, { name: "Kept" });
    const undo = grid.updateOptimistic(1, { score: 99 });
    grid.update(2, { name: "Later" });
    undo();
    expect(grid.getState().changes).toEqual([
      [1, { name: "Kept" }],
      [2, { name: "Later" }],
    ]);
    grid.undo();
    expect(grid.getState().changes).toEqual([[1, { name: "Kept" }]]);
    grid.undo();
    expect(grid.getState().changes).toEqual([]);
  });

  test("leave a newer edit to the same cell in place", () => {
    const grid = createGrid<Item>();
    const undo = grid.updateOptimistic(1, { name: "First" });
    grid.update(1, { name: "Second" });
    undo();
    expect(grid.getState().changes).toEqual([[1, { name: "Second" }]]);
  });
});

test("views survive storage and drop fields with the wrong shape", () => {
  const grid = createGrid<Item>();
  grid.setFilters([{ key: "status", operator: "in", value: ["Active"] }], "or");
  grid.pinColumn("name", false);
  const view = captureView(grid.getState());
  const text = JSON.stringify([
    { name: "Mine", view },
    {
      name: "Broken",
      view: { filters: "x", size: -1, hidden: ["a"], evil: 1 },
    },
    { view },
  ]);
  const [mine, broken, ...rest] = parseViews(text);
  expect(mine.view).toEqual(view);
  expect(broken.view).toEqual({ hidden: ["a"] });
  expect(rest).toEqual([]);
  expect(parseViews("{not json")).toEqual([]);
  expect(parseViews(null)).toEqual([]);
});
