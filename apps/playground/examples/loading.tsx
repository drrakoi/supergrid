import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function Orders({ orders }: { orders?: Order[] }) {
  return (
    <SuperTable
      data={orders ?? []}
      columns={columns}
      loading={!orders} // Only for the first load.
    />
  );
}
