import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

type Props = { orders: Order[]; save: (order: Order) => Promise<void> };

export function Orders({ orders, save }: Props) {
  return (
    <SuperTable
      data={orders}
      columns={columns}
      editable={{
        onSave: (order) => save(order), // If it rejects, the old value returns.
        optimistic: true,
      }}
    />
  );
}
