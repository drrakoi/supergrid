import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <SuperTable
      data={orders}
      columns={columns} // Set foldable: false on a column to keep it open.
      emptyColumns="fold"
    />
  );
}
