import { SuperTable, type SuperTableProps } from "@supergrid/react";
import { columns, type Order } from "./orders";

type Line = { id: number; name: string };

const details: SuperTableProps<Order, Line>["details"] = [
  {
    label: "Lines",
    table: {
      data: async (order, { signal }) => {
        const response = await fetch(`/api/orders/${order.id}/lines`, {
          signal,
        });
        if (!response.ok) throw new Error("Lines could not be loaded.");
        return response.json();
      },
      columns: [{ key: "name" }],
      toolbar: false,
      pagination: false,
    },
  },
];

export function Orders({ orders }: { orders: Order[] }) {
  return <SuperTable data={orders} columns={columns} details={details} />;
}
