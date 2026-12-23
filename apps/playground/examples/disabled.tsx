import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

type Props = { orders: Order[]; locked: boolean };

export function Orders({ orders, locked }: Props) {
  return <SuperTable data={orders} columns={columns} disabled={locked} />;
}
