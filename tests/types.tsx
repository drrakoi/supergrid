import { Grid, SuperTable, defineColumns } from "@supergrid/react";

type User = { id: number; name: string };

const columns = defineColumns<User>([
  { key: "name", render: ({ value }) => value.toUpperCase() },
]);

// @ts-expect-error unknown column
defineColumns<User>([{ key: "missing" }]);

export const example = (
  <Grid
    columns={columns}
    data={[{ id: 1, name: "Ada" }]}
    childrenGrid={{
      data: (user) => [{ total: user.id }],
      columns: [{ key: "total" }],
    }}
  />
);

export const table = (
  <SuperTable
    data={[{ id: 1, name: "Ada" }]}
    rowKey="id"
    columns={columns}
    toolbar={{
      search: { columns: ["name"] },
      filters: { mode: "plain", modes: ["advanced", "command"] },
      export: { formats: ["csv"], scopes: ["selected"] },
    }}
    selection={{ mode: "multiple", toolbar: "floating" }}
    pagination={{ pageSize: 25, pageSizes: [25, 50] }}
    details={[
      {
        label: "Orders",
        table: {
          data: (user) => [{ total: user.id }],
          columns: [{ key: "total" }],
        },
      },
    ]}
  />
);

export const invalid = (
  <SuperTable
    data={[{ id: 1, name: "Ada" }]}
    // @ts-expect-error unknown row key
    rowKey="missing"
    // @ts-expect-error unknown search column
    toolbar={{ search: { columns: ["missing"] } }}
  />
);
