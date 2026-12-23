# SuperTable

```tsx
<SuperTable
  data={customers}
  columns={columns}
  rowKey="id"
  toolbar={{
    title: "Customers",
    search: { placeholder: "Search customers…", columns: ["name", "email"] },
    filters: { modes: ["plain", "advanced", "command"] },
    sort: true,
    view: { columns: true, density: true, pinning: true },
    export: true,
  }}
  selection
  pagination={{ pageSize: 25, pageSizes: [25, 50, 100] }}
  resizable
  reorderable
  editable
/>
```

Most options accept `true` for the defaults or an object for details. Keep `columns`, `details` and plugin arrays outside the component or in `useMemo`.

## Columns

A column describes itself once. Its type decides how the table shows, filters and edits it.

```tsx
const columns = defineColumns<Customer>([
  { key: "name", type: "user", subtitle: "email", hideable: false },
  {
    key: "status",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      { label: "Active", value: "active", variant: "success", icon: "done" },
      { label: "Blocked", value: "blocked", variant: "danger" },
    ],
  },
  { key: "balance", type: "currency", currency: "EUR", align: "right" },
]);
```

| Option        | Effect                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `options`     | Known values. Used by badges, filter lists and the cell editor. An `icon` is shown in the badge.                 |
| `filter`      | `text`, `range`, `date-range`, `multi-select`, `select` or `boolean`. Inferred if omitted. `false` turns it off. |
| `searchable`  | `false` leaves the column out of search. If any column sets `true`, only those columns are searched.             |
| `sortable`    | `false` removes sorting.                                                                                         |
| `hideable`    | `false` keeps the column visible.                                                                                |
| `pinnable`    | `false` removes its pin buttons. Set the initial side with `pinned`.                                             |
| `groupable`   | Offer the column for grouping. On for columns with a list of values.                                             |
| `aggregate`   | `sum`, `average`, `count` or a function of the rows. Shown in the totals row and in group headers.               |
| `avatar`      | `true` shows initials in a `user` column. A key names the column that holds a picture.                           |
| `group`       | A heading shared with the columns next to it.                                                                    |
| `target`      | The expected number. Draws progress and marks values above it. When rows are grouped, it applies to each group.  |
| `tone`        | `muted`, `success`, `warning`, `danger` or `info`, or a function of the cell.                                    |
| `editable`    | `false`, or a function of the row. Return a text instead of `false` to explain the lock in a tooltip.            |
| `description` | Explains the column in a tooltip on its heading.                                                                 |
| `tooltip`     | A function of the cell that returns its tooltip.                                                                 |
| `input`       | Shows the cell as an input at all times. `true`, or `icon`, `placeholder` and `tone`.                            |
| `details`     | Opens details below a single cell, with the same options as an entry of the table's `details`.                   |
| `foldable`    | `false` keeps the column open while it is empty. See [Empty columns](#empty-columns).                            |
| `update`      | Makes a computed column editable. Returns the changed part of the row.                                           |
| `validate`    | Return a message to reject an edit.                                                                              |

## Toolbar

| Option    | Default                          | Details                                                                     |
| --------- | -------------------------------- | --------------------------------------------------------------------------- |
| `search`  | On                               | `placeholder`, `columns`, `debounce` in milliseconds (250)                  |
| `filters` | On if a column declares `filter` | `mode`, `modes`, `columns`, `switcher`                                      |
| `sort`    | Off                              | `multiple`, `reorderable`. Shift-click a header to sort by several columns. |
| `view`    | Off                              | `columns`, `density`, `pinning`, `grouping`, `savedViews`                   |
| `export`  | Off                              | `formats`, `scopes`, `onExport`                                             |

`title`, `description`, `leading`, `refresh`, `fullscreen` and `actions` add the remaining parts. `leading` places your own controls next to the title. Pass `toolbar={false}` to remove it.

**Filter modes** edit the same filters, so switching never loses any. Plain mode has one button per column. Advanced mode builds conditions joined by "and" or "or". Command mode works from the keyboard. Use `switcher: "menu"` for a single button instead.

**Saved views** last until the table unmounts. To keep them between visits, pass `savedViews: { storageKey: "customers" }`, which uses local storage.

**Exports** cover all, filtered or selected rows. Use `onExport` to export on your server instead of downloading.

On a narrow table, actions with `variant: "primary"` stay next to the title as icons. Export and the other actions move into one menu, and `leading` becomes a line that scrolls sideways.

## Timesheets

`dayColumns` returns one editable column per day and a total. The row holds minutes by date.

```tsx
type Line = {
  id: number;
  person: string;
  task: string;
  approved: boolean;
  hours: Record<string, number | null>; // { "2026-12-21": 450 }
};

const columns = [
  ...defineColumns<Line>([{ key: "person" }, { key: "task", pinned: "left" }]),
  ...dayColumns<Line>({
    key: "hours",
    from: "2026-12-21",
    group: "Week 52",
    target: 480,
    editable: (line) => !line.approved,
  }),
];

<SuperTable
  data={lines}
  columns={columns}
  initialState={{ groupBy: "person", hidden: ["person"] }}
  editable={{ onSave: saveLine }}
  pagination={false}
/>;
```

| Option    | Default | Details                                         |
| --------- | ------- | ----------------------------------------------- |
| `days`    | 7       | Number of columns                               |
| `target`  | None    | Minutes per working day. Weekends have none.    |
| `total`   | "Total" | Heading of the total, or `false`                |
| `locale`  | en-GB   | Language of the day names                       |
| `details` | None    | Details for each day, as a function of its date |

The `time` type holds a time of day such as `08:15`. Its cells accept `815`, `8.15`, `8` and `8pm`. `minutesBetween(start, end)` gives the minutes worked and handles shifts past midnight.

Cells of the `duration` type accept `7:30`, `7.5`, `7,5`, `7h 30m` and `45m`. A plain number means hours. `parseDuration` and `formatDuration` from `@supergrid/core` do the same in your own code.

## Column menu

The arrows next to a column name open its menu: sort, pin, group and hide. Clicking the name sorts. Set `columnMenu={false}` to remove the menus.

## Fixed columns

Checkboxes, the details toggle and the row action menu are always fixed. Set `pinned: "left"` or `pinned: "right"` on a column to fix it too. If fixed columns would cover more than 65% of the table, as on a phone, those on the right scroll first. The left ones follow only if they are too wide on their own.

## Grouping

Choose a column in its menu or under View, or call `grid.groupBy("status")`. Each group has a header with its row count and aggregates. A closed group counts as one line when rows are split into pages.

On a server table, the query includes `groupBy`. Sort by that column first. Group headers then cover the rows of the current page, without counts or totals.

## Long tables

`virtualized={{ height: 600 }}` renders only the rows in view. Row heights are measured, so open details, nested tables and group headers can have any height. `rowHeight` is only the first estimate.

## Selection

`selection` accepts `mode`, `disabled`, `toolbar` and `loadIds`. The bulk action bar floats at the bottom of the window by default. Use `toolbar: "inline"` to place it above the rows, which is the default for tables in `details`. Bulk actions with an icon show only the icon, with the label as a tooltip.

The header checkbox selects the current page. The bar then offers every matching row. Rows selected on other server pages are included in `bulkActions` and `grid.getSelectedRows()`.

To select every match on a server table, return their ids from `loadIds`. Rows that were never loaded are only known by id, so use `ids` in bulk actions.

```tsx
<SuperTable
  data={loadCustomers}
  selection={{ loadIds: (query) => api.customerIds(query) }}
  bulkActions={[
    {
      label: "Activate",
      icon: "check",
      onClick: (rows, { ids }) => api.activate(ids),
    },
  ]}
/>
```

The bar with bulk actions floats while the table is on screen, and has its own place below the last row. It needs a page or container that scrolls, without `overflow: hidden` in between.

## Server data

Pass a function to let SuperTable load each page. Keep the function stable across renders.

```tsx
const loadCustomers: Source<Customer> = async ({ signal, ...query }) => {
  const response = await fetch("/api/customers", {
    method: "POST",
    body: JSON.stringify(query),
    signal,
  });
  return response.json(); // { rows, total, facets? }
};
```

`query` holds `page` (starting at 1), `size`, `search`, `sort`, `filters`, `join` and `groupBy`. Unfinished filters are not sent. Return `facets`, for example `{ status: { active: 750 } }`, to show counts in filter lists.

If you already use a data library, pass one page as `data` with the total, and read the query from `onStateChange`.

```tsx
<SuperTable
  data={page.rows}
  pagination={{ rowCount: page.total }}
  fetching={isFetching}
  error={error}
  onRetry={refetch}
  onStateChange={setQuery}
/>
```

## Editing

Double-click a cell, or press Enter or F2. Enter saves and moves down, Tab saves and moves sideways, and Escape cancels. In number and duration cells, start typing to replace the value, or press Delete to clear it.

```tsx
<SuperTable
  editable={{ onSave: (row) => api.save(row), optimistic: true }}
  data={customers}
/>
```

If `onSave` rejects, the editor stays open with the error message. With `optimistic`, the new value shows immediately. A failure restores the old value and offers a retry.

### Save several edits together

With `mode: "draft"`, edits collect until someone saves or discards them. A bar below the table counts them, changed cells are marked, and their tooltip shows the old value. Ctrl+S or ⌘S saves the table in use.

```tsx
<SuperTable
  data={entries}
  columns={[
    { key: "start", label: "In", type: "time", input: { icon: "in" } },
    { key: "end", label: "Out", type: "time", input: { icon: "out" } },
  ]}
  editable={{
    mode: "draft",
    onSaveAll: (changes) => api.save(changes.map(({ row }) => row)),
  }}
/>
```

Each change holds `id`, `row` and `previous`. If `onSaveAll` rejects, the edits stay and the bar shows the error message. This works in nested tables too.

## Ranges

`ranges` turns the table into a sheet. A line below it adds up the selected cells.

| Action                  | How                                               |
| ----------------------- | ------------------------------------------------- |
| Select a range          | Drag, Shift-click or Shift with the arrow keys    |
| Select everything       | Ctrl+A                                            |
| Copy, cut and paste     | Ctrl+C, Ctrl+X and Ctrl+V, also with spreadsheets |
| Continue a series       | Drag the corner of the range                      |
| Copy the first row down | Ctrl+D                                            |
| Clear                   | Delete                                            |
| Undo and redo           | Ctrl+Z and Ctrl+Shift+Z                           |

On a Mac, use ⌘ instead of Ctrl. A paste or fill is one undo step. Cells that are locked or reject the value are skipped and counted. Touch screens scroll instead of selecting ranges.

`onSave` receives new edits, but not an undo or redo. To save those as well, read `grid.getState().changes` in `grid.subscribe`.

## Editing together

`useRoom` shares edits and shows where the others are.

```tsx
const grid = useGrid<Plan>();
const room = useRoom(grid, channel, {
  id: user.id,
  name: user.name,
  color: "#0f766e",
});

<SuperTable
  grid={grid}
  room={room}
  data={plans}
  columns={columns}
  ranges
  editable
/>;
```

A channel is how messages travel. SuperGrid does not include a server. Connect your own, for example a WebSocket that passes each message to everyone else in the room:

```ts
const channel: Channel = {
  send: (message) => socket.send(JSON.stringify(message)),
  subscribe(listener) {
    const receive = (event: MessageEvent) => listener(JSON.parse(event.data));
    socket.addEventListener("message", receive);
    return () => socket.removeEventListener("message", receive);
  },
};
```

Keep the channel stable across renders. `tabChannel("plans")` connects the tabs of one browser, which is enough to try it.

The last edit of a cell wins, in the same order for everyone. A cell is one property of the row, so two people editing different days of one `hours` object replace each other's change. Undo only takes back your own edits. Someone who joins later receives the edits from the others. Nothing is stored when the last person leaves, so save edits on your server too. Check there who may read and change what.

## Live data

`createFeed` holds rows that change many times per second. Pass it as `data`.

```tsx
import { createFeed } from "@supergrid/core";

const feed = createFeed(machines);
socket.onmessage = (event) => feed.push(JSON.parse(event.data)); // [[id, { load: 0.4 }], …]

<SuperTable
  data={feed}
  columns={columns}
  highlightChanges={["load"]}
  pagination={false}
  virtualized={{ height: 600 }}
/>;
```

Updates are merged and shown once per frame, and only in the rows they change. Sorting, filters and totals follow once per second, so rows do not jump while someone reads them. Change that with `settle`. `feed.pause()` holds updates back and `feed.resume()` shows them.

`highlightChanges` tints cells that change. Pass `true` for all columns. `progress` and `sparkline` columns redraw in place.

Column widths are held while a virtual table scrolls and updates. Text that does not fit is cut off and shows in a tooltip.

### Faster with Rust

From about 20,000 rows, let Rust filter, search, sort and total the feed.

```tsx
import { rustIndex } from "@supergrid/wasm";

const feed = createFeed(machines, { index: rustIndex() });
```

After an update, only the rows that changed are placed again. Results are the same as without Rust.

JavaScript takes over by itself when a query uses a computed column, a column with its own `compare`, a list of values, or a text search in number columns. It also takes over when the page's content security policy blocks WebAssembly. Allow it with `script-src 'wasm-unsafe-eval'`.

## Tooltips

Text that is cut off shows in full on hover, and controls with only an icon show their name. There is nothing to set up. Add your own with `description` and `tooltip` on a column.

## Empty columns

`emptyColumns="fold"` shrinks columns without any value to a thin dashed strip. Click it to open the column. Fixed, computed and input columns stay open.

## Table states

| State      | Set by                                 | Shows                                      |
| ---------- | -------------------------------------- | ------------------------------------------ |
| First load | `loading`, or a server function        | Placeholder rows, and no total yet         |
| Updating   | `fetching`, or a server function       | A moving line below the header             |
| Empty      | No rows                                | `states.empty`                             |
| No results | No rows match the filters              | `states.noResults` and a reset button      |
| Error      | `error`, or a rejected server function | `states.error` and a retry button          |
| Stale      | An error while rows are shown          | The rows, with a notice and a retry button |
| Disabled   | `disabled`                             | The table, without interaction             |

While a server table loads another page, sort order or filter, the current rows also fade until the new ones arrive. A quick answer shows neither.

Each message accepts `title`, `description` and `action`. A disabled table is also hidden from screen readers.

## Nested tables

```tsx
details={[
  {
    label: "Orders",
    count: (customer) => customer.orders,
    table: {
      data: (customer, { signal }) => loadOrders(customer.id, signal),
      columns: orderColumns,
      ariaLabel: (customer) => `Orders for ${customer.name}`,
      toolbar: { filters: true, sort: true, view: true },
      pagination: { pageSize: 5 },
      selection: true,
    },
  },
]}
```

A nested table has every feature of the outer one. It keeps its own selection, sorting and filters, including while its row is closed. Pass `toolbar: false` and `pagination: false` for short lists. Use `render` for anything other than a table.

Dashed lines connect a row to each of its nested rows, and selected rows light up their line. Nested tables support `bulkActions` and drafts like any other. To open details below one cell instead of the whole row, set `details` on its column. `dayColumns` accepts `details: (date) => …` for each day.

## Keyboard

The table has one tab stop for its cells. Arrow keys, Home and End move between them. In the Sort and View menus, focus a drag handle and press the up or down arrow to reorder. On a column's resize handle, use the left and right arrows, or Enter to fit the content.

## Density

`density` accepts `compact`, `default`, `comfortable`, `spacious` or `auto`. It changes row height, text size, controls, icons and spacing together. In a compact table, the second line of a `user` column moves next to the first. `auto` follows the width of the table: compact below 640px, default below 1100px, then comfortable. On touch screens, buttons and inputs stay at least 40px high.

## Translation

Pass `labels` as a dictionary keyed by the English text. `TEXTS` lists every key. Missing keys stay English.

```tsx
<SuperTable
  labels={{ "Search…": "Suchen…", "{count} rows": "{count} Zeilen" }}
/>
```

A function works too. With i18next, turn off its separators, because the keys contain punctuation.

```tsx
<SuperTable
  labels={(text) => t(text, { keySeparator: false, nsSeparator: false })}
/>
```

## Right to left

Tables follow the direction of the page, and mirror when it changes. Set it on the page, on any element around the table, or on one table.

```tsx
<html dir="rtl">

<SuperTable dir="rtl" locale="ar-EG" labels={arabic} … />
```

The locale does not set the direction.

- `pinned: "left"` means the side where a line starts, so those columns move to the right. The menus name the side that people see.
- `align` is not mirrored. Numbers with `align: "right"` keep their digits in line.
- The arrow keys, resizing, fill and scrollbars follow what is on screen.
- Every text keeps its own order, such as an English name or a negative number in an Arabic table.

## Your own markup

`useTable` takes the same data and columns and returns `rows`, `columns`, `page`, `pageCount`, `state`, `grid` and `render`. Nothing is drawn for you.

```tsx
const table = useTable({ data: customers, columns });

return table.rows.map((row) => (
  <article key={row.id}>
    {table.columns.map((column) => (
      <p key={column.id}>{table.render(column, row)}</p>
    ))}
  </article>
));
```

`initialState` sets the first sort, filters, grouping, hidden columns and page of `SuperTable`.

## Scrollbars

Scrollbars float over the rows, below the header and between the fixed columns. They show while someone scrolls or points at the table, and take up no space. Scrolling itself stays native. Use `scrollbars="native"` for those of the browser, and `--sg-scrollbar` and `--sg-scrollbar-active` for the colors.

## Theming

Colors are neutral by default. Set tokens in `style`, or on a class of your own loaded after the stylesheet.

```tsx
<SuperTable style={{ "--sg-accent": "#5144cd" }} />
```

```css
.sg-root.customers {
  --sg-accent: #5144cd;
  --sg-radius-lg: 12px;
}
```

| Token                                                                               | Default                      | Controls                                      |
| ----------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------- |
| `--sg-accent`                                                                       | Neutral                      | Selection, focus rings, links and progress    |
| `--sg-primary`                                                                      | Near black, or white in dark | Primary buttons and checkboxes                |
| `--sg-bg`, `--sg-surface`, `--sg-fg`, `--sg-muted`, `--sg-border`                   | Neutral                      | Table, tinted areas, text and lines           |
| `--sg-glass`                                                                        | 82% of the background        | Menus, dialogs and the floating selection bar |
| `--sg-row-compact`, `--sg-row-default`, `--sg-row-comfortable`, `--sg-row-spacious` | 28px, 36px, 44px, 56px       | Lowest row height in each density             |
| `--sg-radius-sm`, `--sg-radius-md`, `--sg-radius-lg`                                | 5px, 10px, 16px              | Checkboxes, menu items, table                 |
| `--sg-radius-full`                                                                  | 999px                        | Buttons, badges and search                    |

Text size, control height and cell padding belong to the density. To change one, use a selector with the density class, such as `.sg-root.customers.compact`.

**Corners** are continuous, as on Apple platforms, in browsers that support the CSS `corner-shape` property. Others show plain rounded corners. Continuous corners look tighter, so those browsers use larger default radii: 7px, 15px and 24px.

**Menus** turn solid when the system asks for less transparency or more contrast.

`theme` accepts `light`, `dark` or `system`.
