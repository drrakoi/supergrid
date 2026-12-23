import { Grid, defineColumns } from "@supergrid/react";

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
