import { useMemo } from "react";
import {
  SuperTable,
  defineColumns,
  useGrid,
  type Theme,
} from "@supergrid/react";

type RecordRow = {
  id: string;
  item: string;
  status: string;
  channel: string;
  date: string;
  quantity: number;
  amount: number;
};

type Kind = "Orders" | "Invoices";
type Customer = { id: number; name: string; orders: number; createdAt: string };

const PRODUCTS = [
  { item: "Studio license", amount: 129 },
  { item: "Team seats × 3", amount: 84 },
  { item: "Cloud storage", amount: 36 },
  { item: "Priority support", amount: 75 },
];

export function countRecords(customer: Customer, kind: Kind) {
  return kind === "Orders" ? customer.orders : Math.ceil(customer.orders / 2);
}

function records(customer: Customer, kind: Kind) {
  const order = kind === "Orders";
  return Array.from({ length: countRecords(customer, kind) }, (_, index) => {
    const number = customer.id + index * 1250;
    const date = new Date(customer.createdAt);
    date.setUTCDate(date.getUTCDate() + 7 * (index + 1));

    const product = PRODUCTS[(number + index) % PRODUCTS.length];
    const quantity = 1 + ((number * 3 + index) % 4);
    return {
      id: (order ? "SG-" : "INV-") + number,
      item: order
        ? product.item
        : ["Annual subscription", "Additional seats", "Support plan"][
            index % 3
          ],
      status: order
        ? ["Processing", "Shipped", "Fulfilled", "Processing"][index % 4]
        : index % 3 === 0
          ? "Open"
          : "Paid",
      channel: ["Web", "Sales", "Partner"][(number + index) % 3],
      date: date.toISOString().slice(0, 10),
      quantity,
      amount: order ? product.amount * quantity : [399, 48, 120][index % 3],
    };
  });
}

export function Related({
  kind,
  customer,
  theme,
  completed,
  mark,
}: {
  kind: Kind;
  customer: Customer;
  theme: Theme;
  completed: ReadonlySet<string>;
  mark: (ids: string[], done: boolean) => void;
}) {
  const grid = useGrid<RecordRow>(5);
  const orders = kind === "Orders";
  const done = orders ? "Fulfilled" : "Paid";
  const action = orders ? "Fulfill" : "Mark paid";
  const data = useMemo(
    () =>
      records(customer, kind).map((row) =>
        completed.has(row.id) ? { ...row, status: done } : row,
      ),
    [customer, kind, completed, done],
  );
  const columns = useMemo(
    () =>
      defineColumns<RecordRow>([
        {
          key: "id",
          label: orders ? "Order" : "Invoice",
          pinned: "left",
          hideable: false,
          render: ({ value }) => (
            <span className="demo-reference">{value}</span>
          ),
        },
        { key: "item", label: orders ? "Product" : "Description" },
        {
          key: "status",
          type: "badge",
          filter: { type: "multi-select", faceted: true },
          options: orders
            ? [
                {
                  label: "Processing",
                  value: "Processing",
                  variant: "warning",
                },
                { label: "Shipped", value: "Shipped", variant: "info" },
                { label: "Fulfilled", value: "Fulfilled", variant: "success" },
              ]
            : [
                { label: "Open", value: "Open", variant: "warning" },
                { label: "Paid", value: "Paid", variant: "success" },
              ],
        },
        {
          key: "channel",
          options: ["Web", "Sales", "Partner"],
          filter: { type: "multi-select", faceted: true },
        },
        { key: "date", label: "Issued", type: "date" },
        { key: "quantity", type: "number", align: "right" },
        { key: "amount", type: "currency", currency: "EUR", align: "right" },
      ]),
    [orders],
  );

  return (
    <SuperTable
      grid={grid}
      theme={theme}
      ariaLabel={kind + " for " + customer.name}
      data={data}
      columns={columns}
      toolbar={{
        search: { placeholder: `Search ${kind.toLowerCase()}…` },
        filters: { columns: ["status", "channel"] },
        sort: true,
        view: true,
        export: true,
      }}
      pagination={{ pageSize: 5, pageSizes: [5, 10, 20] }}
      resizable
      reorderable
      selection={{
        toolbar: "inline",
        disabled: (row) => row.status === done,
      }}
      actionMode="dropdown"
      actions={[
        {
          label: action,
          icon: "check",
          visible: (row) => row.status !== done,
          onClick: (row) => {
            mark([row.id], true);
            grid.select(row.id, false);
          },
        },
        {
          label: orders ? "Reopen order" : "Reopen invoice",
          icon: "refresh",
          visible: (row) => completed.has(row.id),
          onClick: (row) => mark([row.id], false),
        },
        {
          label: "View details",
          icon: "view",
          onClick: (row) =>
            grid.getState().expanded.includes(row.id)
              ? grid.collapse(row.id)
              : grid.expand(row.id),
        },
      ]}
      bulkActions={[
        {
          label: action + " selected",
          icon: "check",
          onClick: (rows) => {
            mark(
              rows.map((r) => r.id),
              true,
            );
            grid.clearSelection();
          },
        },
      ]}
      details={(row) => (
        <div className="demo-summary">
          <strong>{row.item}</strong>
          <span>{customer.name}</span>
          <span>
            {orders ? "Order" : "Invoice"} {row.id} · {row.status}
          </span>
        </div>
      )}
    />
  );
}
