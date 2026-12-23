import { expect, openCustomers, test } from "./fixtures";

test.beforeEach(({ page }) => openCustomers(page));

test("customers", async ({ page }) => {
  await expect(
    page.getByText("Ava Patel", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Collapse all" }).click();
  await page.getByLabel("Toggle details").first().click();
  await expect(page.getByText("SG-1", { exact: true })).toBeVisible();
  await page.getByLabel("Toggle details").first().click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("ava.patel10@example.com")).toBeVisible();
  await page.getByRole("searchbox").first().fill("miles.chen11@");
  await expect(page.getByText("miles.chen11@example.com")).toBeVisible();
  await expect(page.getByLabel("Toggle details")).toHaveCount(1);
  await page.getByText("Pending", { exact: true }).dblclick();
  await page.getByRole("option", { name: "Active" }).click();
  await expect(page.locator("td[data-key='status']")).toHaveText("Active");
  await expect(page.locator("td[data-key='status']")).toBeFocused();
});

test("shared controls and keyboard dismissal", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: /Select all rows/ }).first(),
  ).toHaveAttribute("aria-checked", "mixed");
  await button("Clear selection").click();
  await button("View").click();
  await page.getByRole("checkbox", { name: "Balance" }).click();
  await page.keyboard.press("Escape");
  await expect(button("View")).toBeFocused();
  await expect(page.getByRole("columnheader", { name: "Balance" })).toHaveCount(
    0,
  );
  await button("Export").click();
  await expect(
    page.getByRole("menuitem", { name: "Export all rows as JSON" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox").first().fill("Miles Chen");
  await expect(page.getByText("125 matching rows")).toBeVisible();
  await page.getByRole("combobox", { name: "Page size" }).last().click();
  await page.getByRole("option", { name: "25", exact: true }).click();
  await expect(page.getByText("Page 1 of 5")).toBeVisible();
});

test("row action confirmation", async ({ page }) => {
  await page.getByRole("button", { name: "Actions" }).first().click();
  await page.getByRole("menuitem", { name: "Block customer" }).click();
  const dialog = page.getByRole("dialog", { name: "Block customer?" });
  await dialog.getByRole("button", { name: "Block" }).click();
  await expect(page.locator("td[data-row='1'][data-key='status']")).toHaveText(
    "Blocked",
  );
});

test("context menu, density, sorting and views", async ({ page }) => {
  await page.getByText("ava.patel@example.com").click({ button: "right" });
  await expect(
    page.getByRole("menuitem", { name: "Edit status" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("View").click();
  await page.getByRole("combobox", { name: "Density" }).click();
  await page.getByRole("option", { name: "Compact" }).click();
  await expect(page.locator("main > .sg-root")).toHaveClass(/compact/);
  await page.keyboard.press("Escape");
  await button("Sort").click();
  await button("Add sort").click();
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Status" }).click();
  await button("Add sort").click();
  await page.getByRole("combobox", { name: "Sort by" }).last().click();
  await page.getByRole("option", { name: "Balance" }).click();
  await expect(page.locator('td[data-key="balance"]').first()).toHaveText(
    "€2.50",
  );
  await page.keyboard.press("Escape");
  await button("View").click();
  await page.getByLabel("View name").fill("My sort");
  await button("Save").click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("columnheader", { name: "Customer" })
    .getByRole("button")
    .first()
    .click();
  await expect(button("Sort 1")).toBeVisible();
  // Views are stored, so they are still there after a reload.
  await page.reload();
  await button("View").click();
  await button("My sort").click();
  await expect(button("Sort 2")).toBeVisible();
  await button("Delete My sort").click();
  await expect(button("My sort")).toHaveCount(0);
});

test("mobile toolbar and menu inherit the grid theme", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const root = page.locator("main > .sg-root");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);
  await expect(root).toHaveCSS("background-color", "rgb(10, 10, 10)");
  await page.getByRole("button", { name: "Export" }).first().click();
  await expect(root.getByRole("menu")).toHaveCSS("color", "rgb(250, 250, 250)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Export" }).first(),
  ).toBeFocused();
});

test("system preference, nested themes and overlapping controls", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const grid = page.locator(".sg-grid").first();
  await expect(grid).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(grid.locator(".sg-grid")).toHaveCSS("color-scheme", "light");
  await page.getByLabel("Toggle details").first().click();
  await page.getByRole("button", { name: "System", exact: true }).click();
  await expect(grid).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Advanced" }).click();
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("button", { name: "Add filter" }).click();
  await page.getByRole("combobox", { name: "Field" }).click();
  await page.getByRole("option", { name: "Balance" }).click();
  await page.getByRole("combobox", { name: "Operator" }).click();
  await page.getByRole("option", { name: "is less than" }).click();
  await page.getByLabel("Value", { exact: true }).fill("20");
  await expect(page.getByText("5 matching rows")).toBeVisible();
});

test("pagination boundaries and sticky header after scrolling", async ({
  page,
}) => {
  const first = page.getByRole("button", { name: "First page" }).last();
  const last = page.getByRole("button", { name: "Last page" }).last();
  await expect(first).toBeDisabled();
  await last.click();
  await expect(last).toBeDisabled();
  await expect(page.getByText("Page 125 of 125")).toBeVisible();
  await first.click();
  await page.getByRole("combobox", { name: "Page size" }).last().click();
  await page.getByRole("option", { name: "50", exact: true }).click();
  const scroll = page.locator("main > .sg-grid > .sg-frame > .sg-scroll");
  await scroll.evaluate((el) => (el.scrollTop = 460));
  await expect
    .poll(() => scroll.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(400);
  const box = await scroll.boundingBox();
  const header = await page.locator("thead").first().boundingBox();
  expect(header!.y - box!.y).toBeCloseTo(1, 0);
  await page.getByRole("button", { name: "View", exact: true }).first().click();
  await page.getByRole("checkbox", { name: "Joined" }).click();
  await expect(page.getByRole("columnheader", { name: "Joined" })).toHaveCount(
    0,
  );
});

test("parent and child grids keep their selections and actions independent", async ({
  page,
}) => {
  const orders = page.getByRole("table", { name: "Orders for Ava Patel" });
  const invoices = page.getByRole("table", { name: "Invoices for Ava Patel" });
  await page.getByRole("checkbox", { name: "Select 1", exact: true }).check();
  await orders
    .getByRole("checkbox", { name: "Select SG-1", exact: true })
    .check();
  await page.getByRole("tab", { name: "Orders 7" }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Invoices 4" })).toBeFocused();
  await expect(orders).toBeHidden();
  await invoices.getByRole("checkbox", { name: /Select all rows/ }).check();
  await expect(
    invoices.getByRole("checkbox", { name: "Select INV-1251" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(
    orders.getByRole("checkbox", { name: "Select SG-1", exact: true }),
  ).toBeChecked();
  await expect(page.getByRole("group", { name: /Selected rows/ })).toHaveCount(
    3,
  );
  await page.getByRole("button", { name: "Mark paid selected" }).click();
  await expect(invoices.getByText("Paid", { exact: true })).toHaveCount(4);
  await page.getByRole("button", { name: "Fulfill selected" }).click();
  await expect(orders.getByText("Fulfilled")).toHaveCount(2);
  await expect(
    page.getByRole("checkbox", { name: "Select 1", exact: true }),
  ).toBeChecked();
  await orders.getByRole("button", { name: "Actions" }).first().click();
  await page.getByRole("menuitem", { name: "Reopen order" }).click();
  await expect(orders.getByText("Fulfilled")).toHaveCount(1);
  await page.getByRole("button", { name: "Use tabs" }).click();
  await expect(invoices).toBeVisible();
  await page.getByRole("button", { name: "12 orders for Miles Chen" }).click();
  const second = page.getByRole("table", { name: "Orders for Miles Chen" });
  await second.getByRole("checkbox", { name: /Select all rows/ }).check();
  await page.getByRole("button", { name: "Fulfill selected" }).click();
  await expect(second.getByText("Fulfilled")).toHaveCount(5);
  await page.getByRole("tab", { name: "Orders 7", exact: true }).click();
  await expect(orders.getByText("Fulfilled")).toHaveCount(1);
});
