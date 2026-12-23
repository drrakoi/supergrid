import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Grid } from "@supergrid/react";
import { createGrid, processRows } from "@supergrid/core";
import {
  Switch,
  Checkbox,
} from "../packages/react/src/components/primitives/foundation.js";

test("grid icon overrides and custom action components render on the server", () => {
  const html = renderToStaticMarkup(
    <Grid
      theme="dark"
      selectable
      data={[{ id: 1 }]}
      icons={{ search: () => <svg data-custom="search" /> }}
      actions={[
        {
          icon: () => <svg data-custom="action" />,
          label: "Custom",
          onClick: () => {},
        },
      ]}
    />,
  );
  expect(html).toContain('data-custom="search"');
  expect(html).toContain('data-custom="action"');
  expect(html).toContain("sg-root sg-grid dark");
});

test("checkbox and switch render without a browser", () => {
  const html = renderToStaticMarkup(
    <>
      <Checkbox indeterminate />
      <Switch checked readOnly />
    </>,
  );
  expect(html).toContain('aria-checked="mixed"');
  expect(html).toContain('aria-checked="true"');
});

test("secondary sorts break ties without mutating the source or snapshot", () => {
  const grid = createGrid<{ name: string; score: number | null }>();
  const rows = [3, null, 1, 3].map((score, id) => ({
    id,
    data: { name: "A", score },
  }));
  grid.setState({
    sort: {
      key: "name",
      direction: "asc",
      secondary: [{ key: "score", direction: "desc" }],
    },
  });
  const state = grid.getState();
  const result = processRows(
    rows,
    [
      { id: "name", read: (r) => r.name },
      { id: "score", read: (r) => r.score },
    ],
    state,
  );
  expect(result.map((r) => r.id)).toEqual([0, 3, 2, 1]);
  expect(rows.map((r) => r.id)).toEqual([0, 1, 2, 3]);
  expect(Object.isFrozen(state.sort?.secondary?.[0])).toBe(true);
});
