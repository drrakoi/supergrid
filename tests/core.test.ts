import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { createGrid, csv, initial, processRows } from "@supergrid/core";
import { Grid } from "@supergrid/react";

test("undo restores the previous snapshot and snapshots are frozen", () => {
  const grid = createGrid<{ name: string }>();
  const first = grid.getState();
  grid.update(1, { name: "John" });
  expect(grid.getState().changes).toHaveLength(1);
  grid.undo();
  expect(grid.getState()).toEqual(first);
  grid.redo();
  expect(grid.getState().changes).toHaveLength(1);
  expect(Object.isFrozen(grid.getState().changes)).toBe(true);
});

test("sorting and searching leave the source rows untouched", () => {
  const rows = [
    { id: 1, data: { name: "John" } },
    { id: 2, data: { name: "Jane" } },
  ];
  const fields = [{ id: "name", read: (row: { name: string }) => row.name }];
  const sorted = processRows(rows, fields, {
    ...initial(),
    sort: { key: "name", direction: "asc" },
  });
  expect(sorted[0].id).toBe(2);
  expect(
    processRows(rows, fields, { ...initial(), search: "JO" }),
  ).toHaveLength(1);
  expect(rows[0].id).toBe(1);
});

test("csv escapes spreadsheet formulas", () => {
  expect(csv([{ x: "=1" }], ["x"])).toBe('"x"\r\n"\'=1"');
});

test("the grid renders rows and an empty state on the server", () => {
  const data = [{ id: 1, name: "John" }];
  expect(renderToString(createElement(Grid, { data }))).toContain("John");
  expect(renderToString(createElement(Grid, { data: [] }))).toContain(
    "No results",
  );
});

test("bulk changes form one undo step and keep earlier edits", () => {
  const grid = createGrid<{ name: string; active: boolean }>();
  grid.update(1, { name: "Ada" });
  grid.updateMany([1, 2], { active: true });
  expect(grid.getState().changes).toEqual([
    [1, { name: "Ada", active: true }],
    [2, { active: true }],
  ]);
  grid.undo();
  expect(grid.getState().changes).toEqual([[1, { name: "Ada" }]]);
  grid.redo();
  expect(grid.getState().changes).toHaveLength(2);
});
