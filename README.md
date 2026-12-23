# SuperGrid

SuperGrid is an experimental data grid with a framework-independent TypeScript core, a React renderer and optional Rust/WASM sorting. Start with the [playground](apps/playground/main.tsx) to try the grid. See [implementation limits](apps/documentation/README.md) for current gaps.

## Run locally

Run commands from the repository root. Use Node.js 22.12+ and pnpm 10.12.1, pinned in [package.json](package.json). Rust is optional for everyday React and TypeScript work.

If your shell says `pnpm: command not found`, run `corepack enable pnpm` first. If Corepack is unavailable, install the pinned version with `npm install --global pnpm@10.12.1` instead.

```sh
pnpm --version
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite, usually [localhost:5173](http://localhost:5173). Press `Ctrl+C` to stop the server. The playground remembers Light, Dark or System in local storage. System follows changes to your device appearance.

- **Editing the demo** — Change [apps/playground/main.tsx](apps/playground/main.tsx) while Vite runs.
- **Editing the library** — The playground imports compiled packages. Keep `pnpm dev` running and start the following watcher in a second terminal. Refresh the browser after recompilation if needed.

```sh
pnpm exec tsc -b packages/core packages/react packages/wasm --watch
```

For a one-time rebuild, run `pnpm build:packages`. After intentional dependency changes, run `pnpm install` and include the updated `pnpm-lock.yaml` with the package manifests.

## Format everything

With Rust and rustfmt installed, run both formatters in one command.

```sh
pnpm format && pnpm format:rust
```

| Command                                                           | What it does                                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`                                                     | Writes Prettier changes across supported files, including TypeScript, TSX, JavaScript, CSS, HTML, JSON, YAML and Markdown. |
| `pnpm format:rust`                                                | Runs rustfmt on the Rust crate in `packages/wasm`.                                                                         |
| `pnpm format:check`                                               | Checks Prettier formatting without changing files.                                                                         |
| `cargo fmt --manifest-path packages/wasm/Cargo.toml --check`      | Checks Rust formatting without changing files.                                                                             |
| `pnpm lint`                                                       | Runs Oxlint and fails on warnings.                                                                                         |
| `pnpm exec oxlint --fix apps packages tests playwright.config.ts` | Applies available automatic lint fixes. Review the diff afterward.                                                         |

Editor settings live in [.editorconfig](.editorconfig). Prettier uses [.prettierrc.json](.prettierrc.json), [.prettierignore](.prettierignore) and [.gitignore](.gitignore). Generated builds and the pnpm lockfile are excluded.

## Test and verify

Install the Chromium headless shell once before the first browser test. Repeat after a Playwright upgrade if the browser executable is missing.

```sh
pnpm exec playwright install chromium --only-shell
```

On Linux machines missing browser libraries, use `pnpm exec playwright install --with-deps chromium --only-shell` instead.

**Before opening a pull request**, run the same checks as [CI](.github/workflows/checks.yml).

```sh
pnpm verify
cargo fmt --manifest-path packages/wasm/Cargo.toml --check
cargo check --locked --manifest-path packages/wasm/Cargo.toml
```

`pnpm verify` runs the following steps in order and stops at the first failure. The two Cargo checks run separately.

| Command             | What it checks                                                                       |
| ------------------- | ------------------------------------------------------------------------------------ |
| `pnpm format:check` | Prettier formatting                                                                  |
| `pnpm lint`         | Lint errors and warnings                                                             |
| `pnpm check`        | Package builds and TypeScript checks for the playground, tests and Playwright config |
| `pnpm test`         | Vitest unit and server-rendering tests                                               |
| `pnpm browser`      | Production playground build and Playwright browser tests                             |

### Run individual tests

```sh
# Rebuild imported packages after library changes
pnpm build:packages

# Run only formatter tests
pnpm exec vitest run tests/formatters.test.tsx

# Watch unit tests while editing
pnpm exec vitest tests --watch --exclude "**/*.spec.ts"

# Rebuild the playground and run a single browser test file
pnpm build
pnpm exec playwright test tests/grid.spec.ts
```

Vitest uses `*.test.ts` and `*.test.tsx`. Playwright uses `tests/**/*.spec.ts` and loads the built playground directly. You can leave the dev server stopped. Type-level API examples live in [tests/types.tsx](tests/types.tsx) and run through `pnpm check`.

## Build and benchmark

| Command                                  | Output                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm build:packages`                    | JavaScript and TypeScript declarations in each package's `dist/` directory |
| `pnpm build`                             | Package builds and the production playground in `apps/playground/dist/`    |
| `pnpm exec vite preview apps/playground` | Local preview of the last production playground build                      |
| `pnpm build:wasm`                        | Rust binary at `packages/wasm/dist/supergrid.wasm`                         |

To time and validate a 100,000-row numeric sort in the TypeScript core, run the smoke benchmark.

```sh
pnpm build:packages
node apps/benchmarks/run.mjs
```

### Optional Rust/WASM sorting

With a rustup-managed Rust toolchain, install the formatter and WebAssembly target, then build the binary.

```sh
rustup component add rustfmt
rustup target add wasm32-unknown-unknown
pnpm build:wasm
```

Serve `packages/wasm/dist/supergrid.wasm` at `/supergrid.wasm` or pass its URL to `wasmEngine(url)` from `@supergrid/wasm`. Pass the resulting engine to the grid's `engine` prop and declare numeric columns as `number`, `decimal` or `currency`. Each sort starts a worker, so benchmark your own workload before enabling it.

## Use the React grid

The playground uses workspace packages. The React package requires React and React DOM 18 or later. Import the stylesheet once in your app.

```tsx
import { Grid, defineColumns } from "@supergrid/react";
import "@supergrid/react/styles.css";

const customers = [{ id: 1, name: "Ada", balance: 1250, joined: "2026-01-20" }];

const columns = defineColumns<(typeof customers)[number]>([
  { key: "name", label: "Customer" },
  { key: "balance", type: "currency", currency: "EUR" },
  { key: "joined", type: "date", format: "dd MMM yyyy" },
]);

export function Customers() {
  return <Grid data={customers} columns={columns} selectable editable />;
}
```

### Controls and icons

Import `@supergrid/react/styles.css` once. The React package uses Base UI for accessible interactions and Lucide for its default icons. The UI kit is internal. Use grid props and slots for customization.

```tsx
<Grid
  data={customers}
  columns={columns}
  toolbar={{ columns: true, density: true, sort: true, views: true }}
  filterable={{ mode: "advanced" }}
  exportable
  reorderable
  icons={{ search: MySearchIcon }}
  actionMode="hybrid"
  actions={[
    { label: "Edit", icon: "edit", onClick: editCustomer },
    { label: "Open profile", icon: MyProfileIcon, onClick: openProfile },
  ]}
/>
```

Supply your own icon components and action callbacks in this example. See the [icon registry](packages/react/src/icons/index.tsx) for built-in names. Hybrid actions open from the row menu or a context click.

- The Sort menu applies columns in the order selected. Remote sources receive tie-breakers in `sort.secondary`. Clicking a column header returns to single-column sorting.
- Advanced filters combine conditions with AND, including multiple conditions on one column.
- Views keep column order, visibility, widths, pins, filters, sort, search and page size until the grid unmounts. Saving the same name replaces the previous view.
- The Export menu downloads the filtered rows as CSV or JSON.
- Use `theme="light"`, `"dark"` or `"system"`. Overlays and nested grids inherit the grid's theme. A nested grid can set its own `theme`. To customize one instance, set `className="customers-grid"` and load your overrides after the grid stylesheet.

```css
.sg-root.customers-grid {
  --sg-accent: #1d4ed8;
  --sg-radius-md: 8px;
  --sg-cell-padding: 16px;
}
```

Pin columns with `pinned: "left"` or `pinned: "right"`. The default header supplies the widths for pinned cells. Keep enough space between pinned groups for scrolling on small screens.

The grid uses separate z-index values for pinned cells, sticky headers, bulk actions, popups, backdrops and dialogs. Override the `--sg-layer-*` variables on your grid when integrating with an application that has its own stacking order.

See the [CSS tokens](packages/react/src/styles/tokens.css) and [playground](apps/playground/main.tsx) for the full configuration.

### Cell formatting

Date, datetime and time patterns support `yyyy`, `MMMM`, `MMM`, `MM`, `dd`, `HH`, `mm` and `ss`. ISO calendar dates use UTC. Timestamps use local time. The grid defaults to `en-GB` and `USD`. A currency column can override the grid currency. Percentages use fractions, so 0.25 displays as 25% in English.

For custom output use `format: (value, row) => …`. A column's `render` takes precedence. Sorting and exports use raw values unless configured separately.

### Data and editing

- Use stable unique IDs or supply `getRowId`. Replace arrays immutably.
- Remote sources receive one-based pages and an `AbortSignal`. Keep the source function stable across renders.
- Selection retrieval, aggregates and export operate on loaded data. Exports and aggregates use filtered rows.
- Editing stores local patches until reset. Use `editable.onSave` for persistence.

## Releases for maintainers

Run `pnpm changeset` when a change needs a release note. Select the affected packages and version bumps, then commit the generated Markdown file with the change.

When preparing a release, run `pnpm changeset version`, then `pnpm install`. Review the version, changelog and lockfile changes. Run the full CI checks above and `pnpm build:wasm` before publishing.

**Publishing is public.** Only an authorized maintainer signed in to npm should run `pnpm release`. It builds the packages, playground and WASM binary, then runs `changeset publish`.
