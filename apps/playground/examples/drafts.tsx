import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

type Props = {
  orders: Order[];
  saveAll: (orders: Order[]) => Promise<void>;
};

export function Orders({ orders, saveAll }: Props) {
  return (
    <SuperTable
      data={orders}
      columns={columns}
      editable={{
        mode: "draft",
        onSaveAll: (changes) => saveAll(changes.map(({ row }) => row)),
      }}
    />
  );
}
