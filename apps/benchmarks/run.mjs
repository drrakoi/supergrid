import { initial, processRows } from "@supergrid/core";

const rows = Array.from({ length: 100000 }, (_, id) => ({
  id,
  data: (id * 7919) % 100000,
}));

console.time("100k numeric sort");

const result = processRows(rows, [{ id: "n", read: (x) => x }], {
  ...initial(),
  sort: { key: "n", direction: "asc" },
});

console.timeEnd("100k numeric sort");
if (result.some(({ data }, i) => data !== i)) throw Error("Unexpected order");
