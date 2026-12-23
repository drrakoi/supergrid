import { Grid } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <Grid
      data={orders}
      columns={columns}
      selectable
      filterable={{ mode: "advanced" }}
      exportable
      toolbar={{ title: "Orders", columns: true, sort: true, views: true }}
    />
  );
}
