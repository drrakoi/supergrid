---
"@supergrid/core": minor
"@supergrid/react": minor
"@supergrid/wasm": minor
---

Add `SuperTable`, a data table with a unified toolbar, three filter modes, saved views, export scopes and complete loading, empty and error states. It has fixed row controls, a menu on each column, grouping with totals, and virtual rows of any height. Server tables can select every matching row through `selection.loadIds`. `dayColumns` and the `duration` type build editable timesheets with targets, totals and locked rows. Density now scales the whole table and can follow its width. Every label can be translated, and `useTable` gives access to the data without markup.

Nested tables are connected to their row, and a single cell can open details of its own. Edits can collect as drafts with Save and Discard inside the table, and columns can show as inputs. `ranges` adds copy, paste, fill and totals as in a spreadsheet. `useRoom` shares edits and cursors over your own transport. `createFeed` shows data that changes thousands of times per second, and `rustIndex` from `@supergrid/wasm` filters, sorts and totals it in Rust. `wasmEngine` no longer takes a URL, because the compiled code is part of the package. Tables follow the direction of the page and mirror from right to left. Scrollbars float over the rows and look the same in every browser. Empty columns can fold, and cut-off text has tooltips.

`Grid` keeps its props and renders `SuperTable`. Its look and row heights change: rounded groups with continuous corners, capsule buttons and translucent menus. The default accent color is neutral, `user` columns no longer show initials unless `avatar` is set, and the `grouping` plugin now shows group headers.

Comparisons such as "greater than" no longer match missing values.
