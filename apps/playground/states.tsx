import { useState } from "react";
import { createRoot } from "react-dom/client";
import { processRows, type Source } from "@supergrid/core";
import {
  Grid,
  SuperTable,
  defineColumns,
  useGrid,
  useTable,
  type Labels,
} from "@supergrid/react";

import { Shell } from "./Shell";
import { Usage } from "./Usage";

type Order = {
  id: number;
  item: string;
  status: string;
  total: number;
  placed: string;
};

const statuses = ["Open", "Paid", "Late"];
const orders: Order[] = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  item: `Order ${i + 1}`,
  status: statuses[i % 3],
  total: (i + 1) * 10,
  placed: `2026-${String((i % 12) + 1).padStart(2, "0")}-15`,
}));

const columns = defineColumns<Order>([
  {
    key: "item",
    validate: (value) => !String(value).trim() && "Enter a name",
  },
  {
    key: "status",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      { label: "Open", value: "Open", variant: "info" },
      { label: "Paid", value: "Paid", variant: "success" },
      { label: "Late", value: "Late", variant: "danger" },
    ],
  },
  { key: "total", type: "currency", currency: "EUR", align: "right" },
  { key: "placed", type: "date" },
]);

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

const server: Source<Order> = async ({ signal, ...query }) => {
  await wait(150, signal);
  const rows = processRows(
    orders.map((data) => ({ id: data.id, data })),
    columns.map((column) => ({
      id: column.key!,
      read: (row: Order) => row[column.key as keyof Order],
    })),
    query,
  ).map((row) => row.data);
  const start = (query.page - 1) * query.size;
  return {
    rows: rows.slice(start, start + query.size),
    total: rows.length,
    facets: { status: { Open: 20, Paid: 20, Late: 20 } },
  };
};

let attempts = 0;
const flaky: Source<Order> = async (query) => {
  if (attempts++ === 0) throw new Error("Offline");
  return server(query);
};

function Server() {
  const [bulk, setBulk] = useState("");
  return (
    <>
      <SuperTable
        ariaLabel="Server orders"
        data={server}
        columns={columns}
        toolbar={{ export: true, sort: true }}
        selection={{
          loadIds: async (query) =>
            (
              await server({
                ...query,
                page: 1,
                size: orders.length,
                signal: new AbortController().signal,
              })
            ).rows.map((row) => row.id),
        }}
        bulkActions={[
          {
            label: "Collect",
            onClick: (rows, { ids }) =>
              setBulk(
                ids.length > rows.length
                  ? `${ids.length} ids`
                  : rows.map((r) => r.item).join(", "),
              ),
          },
        ]}
      />
      <output>{bulk}</output>
    </>
  );
}

function Edits({ optimistic }: { optimistic: boolean }) {
  return (
    <SuperTable
      ariaLabel="Edits"
      data={orders.slice(0, 3)}
      columns={columns}
      editable={{
        optimistic,
        onSave: async (row) => {
          await wait(150);
          if (row.item === "Rejected") throw new Error("Name is taken.");
        },
      }}
    />
  );
}

/** Edits collect until they are saved together. */
function Drafts() {
  const [data, setData] = useState(() => orders.slice(0, 3));
  return (
    <SuperTable
      ariaLabel="Drafts"
      data={data}
      columns={columns}
      editable={{
        mode: "draft",
        onSaveAll: async (changes) => {
          await wait(150);
          if (changes.some(({ row }) => row.item === "Rejected"))
            throw new Error("Name is taken.");
          const rows = new Map(changes.map(({ id, row }) => [id, row]));
          setData((all) => all.map((row) => rows.get(row.id) ?? row));
        },
      }}
    />
  );
}

type Delivery = Order & { carrier: string | null; note: string | null };

/** Columns without a value fold until they have one. */
function Folded() {
  return (
    <SuperTable<Delivery>
      ariaLabel="Deliveries"
      data={orders
        .slice(0, 5)
        .map((order) => ({ ...order, carrier: null, note: null }))}
      columns={[
        { key: "item" },
        { key: "carrier", description: "Who brings the order" },
        { key: "note" },
        { key: "total", type: "currency", currency: "EUR", align: "right" },
      ]}
      emptyColumns="fold"
      editable
    />
  );
}

function Nested() {
  return (
    <SuperTable
      ariaLabel="Parents"
      data={orders.slice(0, 2)}
      columns={columns}
      details={[
        {
          label: "Lines",
          table: {
            ariaLabel: "Lines",
            data: (parent) => [
              { id: 1, name: parent.item + " A" },
              { id: 2, name: parent.item + " B" },
            ],
            toolbar: false,
            pagination: false,
            selection: { toolbar: "inline" },
          },
        },
      ]}
    />
  );
}

const log: Order[] = Array.from({ length: 5000 }, (_, i) => ({
  ...orders[i % orders.length],
  id: i + 1,
  item: `Order ${i + 1}`,
}));

/** Rows, open details and group headers all have different heights. */
function Virtual() {
  const grid = useGrid<Order>();
  return (
    <>
      <div className="demo-bar">
        <button type="button" onClick={() => grid.focusCell(4000, "item")}>
          Go to order 4000
        </button>
      </div>
      <SuperTable
        grid={grid}
        ariaLabel="Order log"
        data={log}
        columns={columns}
        toolbar={{ view: { grouping: true } }}
        pagination={false}
        virtualized={{ height: 480 }}
        details={(row) => (
          <div style={{ height: 60 + (row.id % 5) * 40, padding: 12 }}>
            Notes for {row.item}
          </div>
        )}
      />
    </>
  );
}

/** The same columns and data, drawn as cards by the app. */
function Headless() {
  const table = useTable<Order>({
    data: orders,
    columns,
    pagination: { pageSize: 6 },
  });
  return (
    <>
      <div className="demo-bar">
        <input
          aria-label="Search cards"
          placeholder="Search orders…"
          value={table.state.search}
          onChange={(event) => table.grid.search(event.target.value)}
        />
        <button type="button" onClick={() => table.grid.toggleSort("total")}>
          Sort by total
        </button>
      </div>
      <ul className="demo-cards">
        {table.rows.map((row) => (
          <li key={row.id}>
            {table.columns.map((column) => (
              <span key={column.id}>{table.render(column, row)}</span>
            ))}
          </li>
        ))}
      </ul>
      <div className="demo-bar">
        <button
          type="button"
          disabled={table.page <= 1}
          onClick={table.grid.previousPage}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={table.page >= table.pageCount}
          onClick={table.grid.nextPage}
        >
          Next
        </button>
        <span>
          Page {table.page} of {table.pageCount}
        </span>
      </div>
    </>
  );
}

const german: Labels = {
  "Search…": "Suchen…",
  "{count} rows": "{count} Zeilen",
  "{selected} of {rows} selected": "{selected} von {rows} ausgewählt",
  "Rows per page": "Zeilen pro Seite",
  "Page {page} of {pages}": "Seite {page} von {pages}",
};

const arabic: Labels = {
  "Search…": "بحث…",
  "Clear search": "مسح البحث",
  Sort: "ترتيب",
  "Sort by": "ترتيب حسب",
  "Add sort": "إضافة ترتيب",
  "No sorting applied.": "لا يوجد ترتيب.",
  View: "عرض",
  Density: "الكثافة",
  Default: "افتراضي",
  Columns: "الأعمدة",
  "Search columns…": "بحث في الأعمدة…",
  "Saved views": "طرق العرض المحفوظة",
  "Name this view": "اسم طريقة العرض",
  Save: "حفظ",
  "Sort ascending": "ترتيب تصاعدي",
  "Sort descending": "ترتيب تنازلي",
  "Clear sort": "إلغاء الترتيب",
  "Pin left": "تثبيت يسارًا",
  "Pin right": "تثبيت يمينًا",
  Unpin: "إلغاء التثبيت",
  "Hide column": "إخفاء العمود",
  Total: "المجموع",
  "Search {column}…": "بحث في {column}…",
  "{count} rows": "{count} صفًا",
  "{count} selected": "تم تحديد {count}",
  "Select all {count}": "تحديد الكل ({count})",
  "{selected} of {rows} selected": "تم تحديد {selected} من {rows}",
  "{count} matching rows": "{count} صفًا مطابقًا",
  "{selected} selected · {rows}": "تم تحديد {selected} · {rows}",
  "Rows per page": "عدد الصفوف",
  "Page {page} of {pages}": "صفحة {page} من {pages}",
  "No matching results": "لا توجد نتائج",
  "Try adjusting your filters.": "جرّب تغيير عوامل التصفية.",
  "Reset filters": "إعادة الضبط",
};

const arabicStatus: Record<string, string> = {
  Open: "مفتوح",
  Paid: "مدفوع",
  Late: "متأخر",
};
const arabicColumns = defineColumns<Order>([
  { key: "item", label: "الطلب", pinned: "left" },
  {
    key: "status",
    label: "الحالة",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      { label: arabicStatus.Open, value: "Open", variant: "info" },
      { label: arabicStatus.Paid, value: "Paid", variant: "success" },
      { label: arabicStatus.Late, value: "Late", variant: "danger" },
    ],
  },
  {
    key: "total",
    label: "المبلغ",
    type: "currency",
    currency: "EUR",
    align: "right",
    aggregate: "sum",
  },
  { key: "placed", label: "التاريخ", type: "date" },
]);

/** From right to left, whatever the direction of the page. */
function Arabic() {
  return (
    <SuperTable
      dir="rtl"
      locale="ar-EG"
      labels={arabic}
      ariaLabel="الطلبات"
      data={orders.map((order) => ({ ...order, item: `طلب رقم ${order.id}` }))}
      columns={arabicColumns}
      selection
      editable
      toolbar={{ sort: true, view: { columns: true, density: true } }}
    />
  );
}

const cases = {
  headless: () => <Headless />,
  translated: () => (
    <SuperTable
      data={orders}
      columns={columns}
      labels={german}
      locale="de-DE"
      selection
      style={{ "--sg-accent": "#7a2e6d" }}
    />
  ),
  arabic: () => <Arabic />,
  virtual: () => <Virtual />,
  server: () => <Server />,
  error: () => <SuperTable data={flaky} columns={columns} />,
  loading: () => <SuperTable data={[]} columns={columns} loading />,
  fetching: () => (
    <SuperTable data={orders.slice(0, 3)} columns={columns} fetching />
  ),
  empty: () => (
    <SuperTable
      data={[] as Order[]}
      columns={columns}
      states={{
        empty: {
          title: "No orders yet",
          description: "Orders appear here once customers check out.",
        },
      }}
    />
  ),
  disabled: () => (
    <SuperTable
      data={orders.slice(0, 3)}
      columns={columns}
      selection
      disabled
    />
  ),
  edits: () => <Edits optimistic={false} />,
  optimistic: () => <Edits optimistic />,
  drafts: () => <Drafts />,
  folded: () => <Folded />,
  nested: () => <Nested />,
  legacy: () => (
    <Grid
      ariaLabel="Legacy"
      data={orders}
      columns={columns}
      selectable
      filterable={{ mode: "advanced" }}
      exportable
      toolbar={{ title: "Orders", columns: true, sort: true, views: true }}
    />
  ),
};

type Case = keyof typeof cases;
const chosen = new URLSearchParams(location.search).get("case");
const name: Case =
  chosen && Object.hasOwn(cases, chosen) ? (chosen as Case) : "server";

createRoot(document.getElementById("app")!).render(
  <Shell page="states.html" title="Table states">
    {() => (
      <>
        <nav aria-label="States" className="demo-states">
          {Object.keys(cases).map((key) => (
            <a
              key={key}
              href={"?case=" + key}
              aria-current={key === name ? "page" : undefined}
            >
              {key}
            </a>
          ))}
        </nav>
        {cases[name]()}
        <Usage name={name} />
      </>
    )}
  </Shell>,
);
