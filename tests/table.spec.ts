import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, openCase, openCustomers, test } from "./fixtures";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true }).first();
const cell = (page: Page, row: number, key: string) =>
  page.locator(`td[data-row="${row}"][data-key="${key}"]`);
const filters = (page: Page) =>
  page.getByRole("group", { name: "Active filters" });

async function setMode(page: Page, mode: string) {
  await page
    .getByRole("group", { name: "Filter mode" })
    .getByRole("button", { name: mode })
    .click();
}

test.describe("customers", () => {
  test.beforeEach(async ({ page }) => {
    await openCustomers(page);
    await button(page, "Collapse all").click();
  });

  test("filters survive switching between all three modes", async ({
    page,
  }) => {
    await button(page, "Status").click();
    const active = page.locator(".sg-option", { hasText: "Active" });
    await expect(active).toContainText("750");
    await active.click();
    await expect(page.getByText("750 matching rows")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(filters(page)).toContainText("Status is Active");

    await setMode(page, "Advanced");
    await page.getByRole("button", { name: "Filter 1" }).click();
    await expect(page.getByRole("combobox", { name: "Field" })).toHaveText(
      "Status",
    );
    await page.getByRole("button", { name: "Add filter" }).click();
    // An unfinished condition does not change the result.
    await expect(page.getByText("750 matching rows")).toBeVisible();
    await page.getByRole("combobox", { name: "Field" }).last().click();
    await page.getByRole("option", { name: "Balance" }).click();
    await page.getByLabel("Balance maximum").fill("20");
    await expect(page.getByText(/ 3 matching rows$/)).toBeVisible();
    await page.getByRole("combobox", { name: "Combine conditions" }).click();
    await page.getByRole("option", { name: "Or" }).click();
    await expect(page.getByText(/ 752 matching rows$/)).toBeVisible();
    await page.keyboard.press("Escape");

    await setMode(page, "Command");
    await page.getByRole("button", { name: "Filter 2" }).click();
    await page.getByRole("combobox", { name: "Filter by column" }).fill("pla");
    await page.keyboard.press("Enter");
    await page.keyboard.type("team");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(filters(page)).toContainText("Plan is Team");

    await setMode(page, "Plain");
    await expect(
      page.getByRole("button", { name: "Status Active" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Plan Team" })).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(filters(page)).toHaveCount(0);
    await expect(page.getByText("0 of 1,250 rows selected")).toBeVisible();
  });

  test("filters by date and shows no results", async ({ page }) => {
    await button(page, "Joined").first().click();
    await page
      .getByRole("dialog", { name: "Joined filter" })
      .getByLabel("Joined from")
      .fill("2026-09-29");
    await page.getByLabel("Joined to").fill("2026-09-30");
    await expect(filters(page)).toContainText(
      // Safari writes "Sep".
      /Joined is 29 Sept? 2026 – 30 Sept? 2026/,
    );
    await page.keyboard.press("Escape");
    await page.getByRole("searchbox").fill("nobody");
    await expect(page.getByText("No matching results")).toBeVisible();
    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("");
    await expect(cell(page, 1, "name")).toBeVisible();
  });

  test("search clears without moving the layout", async ({ page }) => {
    const search = page.getByRole("searchbox");
    const table = page.getByRole("table", { name: "Customers" });
    const before = await table.boundingBox();
    await search.fill("ava");
    await expect(page.getByText("125 matching rows")).toBeVisible();
    expect((await table.boundingBox())!.y).toBe(before!.y);
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(search).toHaveValue("");
    await expect(search).toBeFocused();
    await expect(page.getByText("of 1,250 rows")).toBeVisible();
  });

  test("selects a page, then every matching row, and runs a bulk action", async ({
    page,
  }) => {
    const all = page.getByRole("checkbox", { name: /Select all rows/ });
    const bar = page.getByRole("group", { name: "Selected rows in Customers" });
    await all.click();
    await expect(bar).toContainText("10 selected");
    await button(page, "Next").click();
    await expect(all).toHaveAttribute("aria-checked", "false");
    await all.click();
    await expect(bar).toContainText("20 selected");
    await all.click();
    await expect(bar).toContainText("10 selected");

    await page.getByRole("searchbox").fill("noah");
    await expect(page.getByText("125 matching rows")).toBeVisible();
    await bar.getByRole("button", { name: "Select all 125" }).click();
    // Noah Kim is on the first page and was already selected.
    await expect(bar).toContainText("134 selected");
    await bar.getByRole("button", { name: "Activate selected" }).click();
    await expect(bar).toHaveCount(0);
    await expect(cell(page, 4, "status")).toHaveText("Active");
  });

  test("shift-click sorts by several columns and the menu reorders them", async ({
    page,
  }) => {
    const header = (name: string) =>
      page.getByRole("columnheader", { name }).getByRole("button").first();
    await header("Status").click();
    await header("Balance").click({ modifiers: ["Shift"] });
    await expect(cell(page, 1183, "balance")).toHaveText("€2.50");
    await page.getByRole("button", { name: "Sort 2" }).click();
    await page
      .getByRole("button", { name: "Reorder Balance" })
      .press("ArrowUp");
    await expect(
      page.getByRole("button", { name: "Reorder Balance" }),
    ).toBeFocused();
    await expect(
      page.getByRole("columnheader", { name: "Balance" }),
    ).toHaveAttribute("aria-sort", "ascending");

    const grip = await page
      .getByRole("button", { name: "Reorder Balance" })
      .boundingBox();
    const target = await page
      .getByRole("button", { name: "Reorder Status" })
      .boundingBox();
    await page.mouse.move(grip!.x + 8, grip!.y + 8);
    await page.mouse.down();
    await page.mouse.move(target!.x + 8, target!.y + 12, { steps: 4 });
    await page.mouse.up();
    await expect(
      page.getByRole("columnheader", { name: "Status" }),
    ).toHaveAttribute("aria-sort", "ascending");
  });

  test("a column menu sorts, pins, groups and hides", async ({ page }) => {
    const choose = async (column: string, item: string) => {
      await button(page, column + " column menu").click();
      await page.getByRole("menuitem", { name: item }).click();
    };
    await choose("Balance", "Sort descending");
    await expect(
      page.getByRole("columnheader", { name: "Balance" }),
    ).toHaveAttribute("aria-sort", "descending");
    await choose("Balance", "Clear sort");
    await choose("Joined", "Pin right");
    await expect(
      page.getByRole("columnheader", { name: "Joined" }),
    ).toHaveAttribute("data-pin", "right");
    await choose("Joined", "Unpin");
    await choose("Plan", "Hide column");
    await expect(page.getByRole("columnheader", { name: "Plan" })).toHaveCount(
      0,
    );

    await choose("Status", "Group by status");
    const groups = page.locator(".sg-group");
    await expect(groups).toHaveCount(1);
    await expect(groups).toContainText("Active750");
    await button(page, "Toggle status Active").click();
    // A closed group takes one line, so the next group moves onto the page.
    await expect(groups).toHaveCount(2);
    await expect(page.getByText("Page 1 of 51")).toBeVisible();
    await page.getByRole("checkbox", { name: "Select status Active" }).click();
    await expect(page.getByText("750 of 1,250 rows selected")).toBeVisible();
    await choose("Status", "Stop grouping");
    await expect(groups).toHaveCount(0);
  });

  test("row controls, names and actions stay fixed at every width", async ({
    page,
  }) => {
    const scroll = page.locator("main > .sg-grid > .sg-frame > .sg-scroll");
    const left = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((element) => element.getBoundingClientRect().left);
    const spots = [
      "tbody .sg-expander",
      "tbody .sg-actions",
      "tbody .sg-person",
    ];
    for (const width of [760, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await scroll.evaluate(async (element) => {
        element.scrollLeft = 0;
        // Fixed columns are measured again once the new width is laid out.
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      });
      const before = await Promise.all(spots.map(left));
      await scroll.evaluate((element) => (element.scrollLeft = 120));
      await expect(scroll).toHaveAttribute("data-more-left", "");
      const after = await Promise.all(spots.map(left));
      expect(
        after.filter((x, i) => Math.abs(x - before[i]) < 1),
        `fixed at ${width}`,
      ).toHaveLength(3);
    }
  });

  test("the selection bar stays in view and deletes after confirming", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 500 });
    await page.getByRole("checkbox", { name: "Select 2", exact: true }).click();
    const bar = page.getByRole("group", { name: "Selected rows in Customers" });
    await expect(bar).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const last = (await page
      .getByRole("button", { name: "Last page" })
      .boundingBox())!;
    expect(last.y + last.height).toBeLessThan((await bar.boundingBox())!.y);
    await bar.getByRole("button", { name: "Delete selected" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(cell(page, 2, "name")).toHaveCount(0);
    await expect(page.locator(".sg-total")).toHaveText("1,249");
  });

  test("server mode groups and selects every match", async ({ page }) => {
    await button(page, "Server").click();
    await expect(cell(page, 1, "name")).toBeVisible();
    await page.getByRole("searchbox").fill("noah");
    await expect(page.getByText("125 matching rows")).toBeVisible();
    await page.getByRole("checkbox", { name: "Select 4", exact: true }).click();
    const bar = page.getByRole("group", { name: "Selected rows in Customers" });
    await bar.getByRole("button", { name: "Select all 125" }).click();
    await expect(bar).toContainText("125 selected");
    await expect(bar.getByText("Select all")).toHaveCount(0);
    await bar.getByRole("button", { name: "Activate selected" }).click();
    await expect(cell(page, 4, "status")).toHaveText("Active");

    await button(page, "Plan column menu").click();
    await page.getByRole("menuitem", { name: "Group by plan" }).click();
    // The server sorts by plan, so one group fills the first page.
    await expect(page.locator(".sg-group")).toHaveCount(1);
    await expect(page.locator(".sg-group")).toContainText("Scale");
    await expect(page.locator("td[data-key='plan']")).toHaveText(
      Array(10).fill("Scale"),
    );
  });

  test("the inner table filters, sorts, pages and pins on its own", async ({
    page,
  }) => {
    await page.getByLabel("Toggle details").first().click();
    const panel = page.locator(".sg-relation").first();
    const rows = panel.locator("td[data-key='id']");
    await expect(rows).toHaveCount(5);
    await panel.getByRole("button", { name: "Next" }).click();
    await expect(rows).toHaveCount(2);
    await panel.getByRole("button", { name: "Amount", exact: true }).click();
    await panel
      .getByRole("button", { name: "Status", exact: true })
      .first()
      .click();
    await page.locator(".sg-option", { hasText: "Shipped" }).click();
    await page.keyboard.press("Escape");
    await expect(rows).toHaveCount(2);
    await panel.getByRole("searchbox").fill("SG-1251");
    await expect(rows).toHaveCount(1);
    await expect(page.getByText("0 of 1,250 rows selected")).toBeVisible();
    await expect(rows.first()).toHaveAttribute("data-pin", "left");
  });

  test("pins and reorders columns from the view menu", async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 800 });
    await button(page, "View").click();
    await page.getByLabel("Search columns").fill("bal");
    await expect(
      page.getByRole("button", { name: /^Pin .* left$/ }),
    ).toHaveCount(1);
    await page.getByRole("button", { name: "Pin Balance left" }).click();
    await page.keyboard.press("Escape");
    const scroll = page.locator("main > .sg-grid > .sg-frame > .sg-scroll");
    const before = await cell(page, 1, "balance").boundingBox();
    await scroll.evaluate((element) => (element.scrollLeft = 300));
    const after = await cell(page, 1, "balance").boundingBox();
    expect(after!.x).toBeCloseTo(before!.x, 0);
    // The row checkbox stays next to the pinned column instead of under it.
    await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
    await expect(page.getByText("1 selected").first()).toBeVisible();
  });

  test("resizes a column by dragging and fits it again", async ({ page }) => {
    const header = page.getByRole("columnheader", { name: "Customer" });
    const handle = page.getByRole("separator", { name: "Resize Customer" });
    const box = (await handle.boundingBox())!;
    const start = (await header.boundingBox())!.width;
    await page.mouse.move(box.x + 4, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 84, box.y + 10, { steps: 4 });
    await page.mouse.up();
    const wide = (await header.boundingBox())!.width;
    expect(wide).toBeGreaterThan(start + 40);
    await handle.dblclick();
    expect((await header.boundingBox())!.width).toBeLessThan(wide - 40);
    await expect(header).toHaveAttribute("draggable", "true");
  });

  test("moves between cells with one tab stop", async ({ page }) => {
    const body = page.getByRole("table", { name: "Customers" });
    await expect(body.locator("td[tabindex='0']")).toHaveCount(1);
    await cell(page, 1, "name").focus();
    await page.getByLabel("Toggle details").first().click();
    await cell(page, 1, "name").focus();
    await page.keyboard.press("ArrowDown");
    // The open details row in between is skipped.
    await expect(cell(page, 2, "name")).toBeFocused();
    await page.keyboard.press("End");
    await expect(cell(page, 2, "createdAt")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(cell(page, 2, "name")).toBeFocused();
    await expect(
      body.locator(":scope > tbody > tr > td[tabindex='0']"),
    ).toHaveCount(1);
  });

  test("exports only the selected rows", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Select 2", exact: true }).click();
    await button(page, "Export").click();
    const download = page.waitForEvent("download");
    await page
      .getByRole("menuitem", { name: "Export selected rows (1) as CSV" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("grid.csv");
    const text = await readFile(await file.path(), "utf8");
    expect(text.split("\r\n")).toHaveLength(2);
    expect(text).toContain('"Miles Chen"');
  });

  test("adds a customer at the top", async ({ page }) => {
    await button(page, "Add customer").click();
    await expect(cell(page, 1251, "name")).toContainText("New customer");
    await expect(page.locator(".sg-total")).toHaveText("1,251");
  });

  test("the toolbar fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
    await expect(button(page, "View")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
  });
});

test("server data pages, filters and keeps selections across pages", async ({
  page,
}) => {
  await openCase(page, "server");
  await expect(page.locator(".sg-skeleton-row").first()).toBeVisible();
  await expect(cell(page, 1, "item")).toBeVisible();
  await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
  await button(page, "Next").click();
  // The old page stays up while the next one loads.
  await expect(page.getByText("Updating…")).toBeAttached();
  await expect(cell(page, 1, "item")).toBeVisible();
  await expect(cell(page, 11, "item")).toBeVisible();
  await page.getByRole("checkbox", { name: "Select 11", exact: true }).click();
  await button(page, "Collect").click();
  await expect(page.locator("output")).toHaveText("Order 1, Order 11");

  await button(page, "Status").click();
  await expect(page.locator(".sg-option").first()).toContainText("20");
  await page.locator(".sg-option", { hasText: "Late" }).click();
  await expect(page.getByText("2 selected · 20 matching rows")).toBeVisible();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
});

test("virtual rows measure details and groups", async ({ page }) => {
  await openCase(page, "virtual");
  const scroll = page.locator(".sg-scroll");
  const height = () => scroll.evaluate((element) => element.scrollHeight);
  const before = await height();
  await page.getByLabel("Toggle details").first().click();
  await expect(page.getByText("Notes for Order 1")).toBeVisible();
  // Order 1 has a panel 100px tall, plus its padding and a border.
  await expect.poll(height).toBe(before + 125);
  expect(await page.locator("tbody > tr").count()).toBeLessThan(40);

  await button(page, "Go to order 4000").click();
  await expect(cell(page, 4000, "item")).toBeFocused();
  await expect(cell(page, 4000, "item")).toBeInViewport();
  await scroll.evaluate((element) => (element.scrollTop = 0));
  await expect(page.getByText("Notes for Order 1")).toBeVisible();

  await button(page, "Status column menu").click();
  await page.getByRole("menuitem", { name: "Group by status" }).click();
  await button(page, "Toggle status Late").click();
  await button(page, "Toggle status Open").click();
  await expect(page.locator(".sg-group")).toHaveCount(3);
  // Order 4000 is in the closed "Open" group, which opens for it.
  await button(page, "Go to order 4000").click();
  await expect(cell(page, 4000, "item")).toBeFocused();
});

test("a failed load can be retried", async ({ page }) => {
  await openCase(page, "error");
  await expect(page.getByText("Unable to load data")).toBeVisible();
  await button(page, "Try again").click();
  await expect(cell(page, 1, "item")).toBeVisible();
});

test("empty, loading, updating and disabled tables", async ({ page }) => {
  await openCase(page, "empty");
  await expect(
    page.locator(".sg-root").getByText("No orders yet"),
  ).toBeVisible();
  await openCase(page, "loading");
  await expect(page.locator(".sg-skeleton-row")).toHaveCount(10);
  await expect(page.getByRole("table")).toHaveAttribute("aria-busy", "true");
  await openCase(page, "fetching");
  await expect(cell(page, 1, "item")).toBeVisible();
  await expect(page.locator(".sg-fetch")).toBeAttached();
  await openCase(page, "disabled");
  await page.keyboard.press("Tab");
  for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => !!document.activeElement?.closest(".sg-grid")),
  ).toBe(false);
});

test("edits validate, cancel, and stay open when saving fails", async ({
  page,
}) => {
  await openCase(page, "edits");
  const item = cell(page, 1, "item");
  await item.focus();
  await page.keyboard.press("Enter");
  const input = page.getByLabel("Edit Item");
  await input.fill(" ");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Enter a name");
  await input.press("Escape");
  await expect(item).toHaveText("Order 1");
  await expect(item).toBeFocused();

  await page.keyboard.press("Enter");
  await input.fill("Rejected");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Name is taken.");
  await expect(input).toHaveValue("Rejected");
  await input.fill("Accepted");
  await input.press("Enter");
  await expect(item).toHaveText("Accepted");

  await cell(page, 1, "status").dblclick();
  await expect(page.getByRole("option", { name: "Paid" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cell(page, 1, "status")).toHaveText("Open");
  await expect(page.getByLabel("Edit Status")).toHaveCount(0);
});

test("optimistic edits show at once and roll back on failure", async ({
  page,
}) => {
  await openCase(page, "optimistic");
  const item = cell(page, 1, "item");
  await item.dblclick();
  await page.getByLabel("Edit Item").fill("Rejected");
  await page.getByLabel("Edit Item").press("Enter");
  await expect(item).toHaveText("Rejected");
  await expect(page.getByRole("alert")).toContainText(
    "Unable to save item. Name is taken.",
  );
  await expect(item).toHaveText("Order 1");
  await button(page, "Dismiss").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("nested tables keep their state while closed", async ({ page }) => {
  await openCase(page, "nested");
  const toggle = page.getByLabel("Toggle details");
  await toggle.first().click();
  const lines = page.getByRole("table", { name: "Lines" });
  await lines.getByRole("checkbox", { name: "Select 2" }).click();
  await toggle.first().click();
  await expect(lines).toHaveCount(0);
  await toggle.last().click();
  await expect(
    lines.getByRole("checkbox", { name: "Select 2" }),
  ).not.toBeChecked();
  await toggle.last().click();
  await toggle.first().click();
  await expect(lines.getByRole("checkbox", { name: "Select 2" })).toBeChecked();
});

test("the original Grid props still work", async ({ page }) => {
  await openCase(page, "legacy");
  await button(page, "Filter").click();
  await button(page, "Add filter").click();
  await page.getByLabel("Value", { exact: true }).fill("Order 60");
  await expect(page.getByText("1 matching row")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("checkbox", { name: "Select 60" }).click();
  await expect(
    page.getByRole("group", { name: "Selected rows in Legacy" }),
  ).toContainText("1 selected");
  await button(page, "View").click();
  await page.getByRole("checkbox", { name: "Status" }).click();
  await expect(page.getByRole("columnheader", { name: "Status" })).toHaveCount(
    0,
  );
});

test("spacing follows the density at every width", async ({ page }) => {
  await openCustomers(page);
  await button(page, "Collapse all").click();
  const root = page.locator("main > .sg-grid");

  for (const width of [1280, 1000, 760, 390]) {
    await page.setViewportSize({ width, height: 860 });
    const layout = await root.evaluate(async (element) => {
      // Fixed columns are measured again once the new width is laid out.
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      const box = (selector: string) =>
        element.querySelector(selector)!.getBoundingClientRect();
      const row = "tbody > tr:first-child ";
      const middle = (rect: DOMRect) => rect.top + rect.height / 2;
      const expander = box(row + ".sg-expander");
      const checkbox = box(row + ".sg-checkbox");
      const person = box(row + ".sg-person");
      const table = box(".sg-scroll");
      return {
        padding: parseFloat(
          getComputedStyle(element.querySelector(row + "td:not(.sg-utility)")!)
            .paddingLeft,
        ),
        gaps: [
          expander.left - table.left - 1,
          checkbox.left - expander.right,
          person.left - checkbox.right,
        ],
        centers: [expander, checkbox, person].map(middle),
        rightEdges: [
          box(".sg-tools-end > :last-child").right,
          box(".sg-page-nav > :last-child").right,
          table.right,
        ],
        cutHeaders: [...element.querySelectorAll(".sg-header-label")].filter(
          (label) => label.scrollWidth > label.clientWidth && label.clientWidth,
        ).length,
      };
    });
    const { padding } = layout;
    expect(layout.gaps, `gaps at ${width}`).toEqual([
      padding,
      padding,
      padding,
    ]);
    expect(
      Math.max(...layout.centers) - Math.min(...layout.centers),
      `centers at ${width}`,
    ).toBeLessThan(1);
    expect(
      new Set(layout.rightEdges.map(Math.round)).size,
      `edges at ${width}`,
    ).toBe(1);
    expect(layout.cutHeaders).toBe(0);
  }
});
