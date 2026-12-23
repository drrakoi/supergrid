import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <SuperTable
      data={orders}
      columns={columns}
      states={{
        empty: {
          title: "No orders yet",
          description: "Orders appear here once customers check out.",
        },
      }}
    />
  );
}
