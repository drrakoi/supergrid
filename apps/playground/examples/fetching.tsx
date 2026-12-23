import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

type Props = { orders: Order[]; isFetching: boolean };

export function Orders({ orders, isFetching }: Props) {
  return (
    <SuperTable
      data={orders}
      columns={columns}
      fetching={isFetching} // The rows stay while new ones load.
    />
  );
}
