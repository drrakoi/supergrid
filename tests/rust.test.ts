import { expect, test } from "vitest";
import {
  createFeed,
  processRows,
  type Arrangement,
  type Field,
  type FilterRule,
  type Sort,
} from "@supergrid/core";
import { rustIndex } from "@supergrid/wasm";

type Item = {
  id: number;
  name: string;
  site: string | null;
  load: number | null;
  day: string;
};

/** The same numbers on every run, so a failure can be repeated. */
function createRandom(seed = 7) {
  let state = seed;
  return (limit: number) => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
}
const random = createRandom();
const SITES = ["Aarhus", "bilbao", "Bilbao", "Cork", null];
const create = (id: number): Item => ({
  id,
  name: `Press ${random(4000)}`,
  site: SITES[random(5)],
  load: random(9) ? random(200) / 4 - 10 : null,
  day: `2026-0${1 + random(9)}-1${random(9)}`,
});

const fields: Field<Item>[] = [
  ...(["name", "site"] as const).map((id) => ({
    id,
    plain: true,
    read: (row: Item) => row[id],
  })),
  { id: "load", plain: true, kind: "number", read: (row) => row.load },
  { id: "day", plain: true, kind: "date", read: (row) => row.day },
  { id: "double", kind: "number", read: (row) => (row.load ?? 0) * 2 },
];
const byId = new Map(fields.map((field) => [field.id, field]));
const searchable = fields.slice(0, 2);
const rule = (
  key: string,
  operator: FilterRule["operator"],
  value: unknown = null,
): FilterRule => ({ key, operator, value });
const asc = (key: string, direction: "asc" | "desc" = "asc"): Sort => ({
  key,
  direction,
});
const query = (part: Partial<Arrangement>): Arrangement => ({
  sort: null,
  filters: [],
  join: "and",
  search: "",
  ...part,
});

const QUERIES: Arrangement[] = [
  query({ sort: asc("load") }),
  query({ sort: asc("load", "desc") }),
  query({ sort: asc("name") }),
  query({
    sort: {
      key: "site",
      direction: "desc",
      secondary: [
        { key: "load", direction: "asc" },
        { key: "name", direction: "desc" },
      ],
    },
  }),
  query({ filters: [rule("load", "between", [0, 20])], sort: asc("day") }),
  query({ filters: [rule("load", "gt", 0), rule("load", "lte", "5")] }),
  query({ filters: [rule("site", "in", ["Cork", "Bilbao"])], search: "1" }),
  query({
    filters: [rule("site", "empty"), rule("day", "lt", "2026-03-01")],
    join: "or",
    sort: asc("load"),
  }),
  query({ filters: [rule("site", "not", "Cork")], search: "press 12" }),
];

async function createPair(rows: Item[]) {
  const index = rustIndex<Item>();
  const feed = createFeed(rows, { index, settle: 1 });
  await new Promise<void>((resolve) => index.onReady!(resolve));
  return feed;
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

test("Rust arranges rows exactly as JavaScript does, also after updates", async () => {
  const feed = await createPair(
    Array.from({ length: 3000 }, (_, id) => create(id)),
  );
  function check(query: Arrangement) {
    const rows = feed.arrange(query, byId, searchable);
    const expected = processRows(
      feed.getRows(),
      fields,
      { ...query, page: 1, size: 10 },
      ["name", "site"],
    );
    expect(rows?.map(({ id }) => id)).toEqual(expected.map(({ id }) => id));
    const sum = expected.reduce(
      (total, { data }) => total + (data.load ?? 0),
      0,
    );
    expect(feed.sum(byId.get("load")!, true)).toBeCloseTo(sum);
  }

  for (const query of QUERIES) {
    check(query);
    // Few changes are merged into the order, many sort everything again.
    for (const count of [1, 40, 2500]) {
      feed.push(
        Array.from({ length: count }, () => {
          const { id, ...patch } = create(random(3000));
          return [id, patch] as const;
        }),
      );
      await settle();
      check(query);
    }
  }
});

test("Rust leaves what it cannot hold to JavaScript", async () => {
  const feed = await createPair([create(1), create(2)]);
  const arrange = (part: Partial<Arrangement>, search = searchable) =>
    feed.arrange(query(part), byId, search);
  expect(arrange({ sort: asc("double") })).toBeUndefined();
  expect(arrange({ search: "1" }, fields)).toBeUndefined();
  expect(arrange({ filters: [rule("load", "notEmpty")] })).toBeUndefined();
  expect(arrange({ sort: asc("load") })).toHaveLength(2);
  // A number column that receives a text cannot stay a number column.
  feed.push([[1, { load: "much" as unknown as number }]]);
  await settle();
  expect(arrange({ sort: asc("load") })).toBeUndefined();
  feed.set([create(3)]);
  expect(arrange({ sort: asc("load") })).toHaveLength(1);
});
