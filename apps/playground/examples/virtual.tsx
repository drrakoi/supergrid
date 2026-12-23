import { SuperTable, useGrid } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function OrderLog({ orders }: { orders: Order[] }) {
  const grid = useGrid<Order>();

  return (
    <>
      <button onClick={() => grid.focusCell(4000, "item")}>
        Go to order 4000
      </button>
      <SuperTable
        grid={grid}
        data={orders}
        columns={columns}
        pagination={false}
        virtualized={{ height: 480 }}
      />
    </>
  );
}
