import { describe, expect, test } from "vitest";
import {
  groupedSort,
  groupEntries,
  groupRows,
  withHeaders,
  type Row,
} from "@supergrid/core";

type Item = { team: string | null };
const field = { id: "team", read: (row: Item) => row.team };
const rows: Row<Item>[] = ["a", "a", "b", null].map((team, id) => ({
  id,
  data: { team },
}));
const groups = groupRows(rows, field);

describe("grouping", () => {
  test("keeps row order and gathers missing values", () => {
    expect(groups.map((group) => [group.key, group.rows.length])).toEqual([
      ["a", 2],
      ["b", 1],
      ["", 1],
    ]);
  });

  test("a closed group takes one line", () => {
    const entries = groupEntries(groups, ["a"]);
    expect(entries.map((entry) => entry.kind)).toEqual(["group", "row", "row"]);
  });

  test("a page that starts inside a group repeats its header", () => {
    const page = withHeaders(groupEntries(groups, []).slice(1));
    expect(page.map((entry) => entry.kind)).toEqual([
      "group",
      "row",
      "group",
      "row",
      "group",
      "row",
    ]);
  });

  test("sorts by the group first and keeps a chosen direction", () => {
    expect(groupedSort({ key: "x", direction: "desc" }, "team")).toMatchObject({
      key: "team",
      direction: "asc",
      secondary: [{ key: "x", direction: "desc" }],
    });
    expect(
      groupedSort({ key: "team", direction: "desc" }, "team"),
    ).toMatchObject({ key: "team", direction: "desc" });
  });
});
