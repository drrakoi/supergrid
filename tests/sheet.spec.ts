import type { Page } from "@playwright/test";
import { expect, openCase, test } from "./fixtures.js";

const open = (page: Page, path: string) =>
  page.goto("http://grid.test/" + path);
/** A cell of the outer table. Nested tables reuse row ids. */
const cell = (page: Page, row: number, key: string) =>
  page.locator(
    `main > .sg-grid > .sg-frame > .sg-scroll > table > tbody > tr > td[data-row="${row}"][data-key="${key}"]`,
  );
const tip = (page: Page) => page.getByRole("tooltip");
/** Clock times are edited in a table of their own. */
const entries = (page: Page) =>
  page.getByRole("table", { name: "Clock times for Discovery" });
const entry = (page: Page, day: number, key: string) =>
  entries(page).locator(`tr[data-item] > td[data-key="${key}"]`).nth(day);

async function type(page: Page, text: string, key: string) {
  await page.keyboard.type(text);
  await page.keyboard.press(key);
}

async function drag(page: Page, from: [number, string], to: [number, string]) {
  const start = (await cell(page, ...from).boundingBox())!;
  const end = (await cell(page, ...to).boundingBox())!;
  await page.mouse.move(start.x + 20, start.y + 12);
  await page.mouse.down();
  await page.mouse.move(end.x + 20, end.y + 12, { steps: 5 });
  await page.mouse.up();
}

/** Sends the event itself, so tests never touch the real clipboard. */
const clipboard = (page: Page, name: "copy" | "cut" | "paste", text = "") =>
  page.evaluate(
    ([name, text]) => {
      const event = new ClipboardEvent(name, {
        clipboardData: new DataTransfer(),
        bubbles: true,
        cancelable: true,
      });
      // Firefox starts the event with empty data of its own.
      event.clipboardData!.setData("text/plain", text);
      document.activeElement!.dispatchEvent(event);
      return event.clipboardData!.getData("text/plain");
    },
    [name, text] as const,
  );

const expandFirst = (page: Page) =>
  page.locator("tr:not(.sg-group) > td > .sg-expander").first().click();

async function openEntries(page: Page) {
  await open(page, "timesheet.html");
  await expandFirst(page);
  await expect(entries(page)).toBeVisible();
}

test("clock times are filled in, saved together and add up", async ({
  page,
}) => {
  await openEntries(page);
  await entry(page, 3, "start").focus();
  await type(page, "815", "Tab");
  await expect(entry(page, 3, "end")).toBeFocused();
  // Only digits start an edit, so the rest goes into the open editor.
  await type(page, "5pm", "Tab");
  await expect(entry(page, 3, "start")).toHaveText("08:15");
  await expect(entry(page, 3, "end")).toHaveText("17:00");
  await expect(entry(page, 3, "worked")).toHaveText("8:45");
  await expect(entries(page).locator("th[data-active]")).toHaveText("Break");

  // Nothing reaches the week before it is saved.
  await expect(cell(page, 1, "2026-12-24")).toHaveText("—");
  await expect(page.getByText("2 unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(cell(page, 1, "2026-12-24")).toHaveText("8:45");
  await expect(page.getByText("unsaved change")).toHaveCount(0);

  await entry(page, 3, "end").focus();
  await type(page, "16", "Enter");
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(entry(page, 3, "end")).toHaveText("17:00");
});

test("a nested table has bulk actions and connected rows", async ({ page }) => {
  await openEntries(page);
  const rail = page.locator(".sg-rail").first();
  await expect(rail.locator("circle")).toHaveCount(7);
  const boxes = entries(page).locator("tbody").getByRole("checkbox");
  await boxes.nth(4).click();
  await boxes.nth(5).click();
  await expect(rail.locator("g[data-active]")).toHaveCount(2);
  // Each branch ends at the middle of its row.
  await expect
    .poll(async () => {
      const dot = (await rail.locator("circle").nth(4).boundingBox())!;
      const row = (await entry(page, 4, "day").boundingBox())!;
      return Math.abs(dot.y + dot.height / 2 - row.y - row.height / 2);
    })
    .toBeLessThan(2);

  await page.getByRole("button", { name: "Fill 9 to 5" }).click();
  await expect(entry(page, 4, "start")).toHaveText("09:00");
  await expect(entry(page, 5, "worked")).toHaveText("7:30");
  await expect(page.getByText("in 2 rows")).toBeVisible();
});

test("one day opens below its cell and keeps newer values", async ({
  page,
}) => {
  await open(page, "timesheet.html");
  const day = cell(page, 1, "2026-12-24");
  const toggle = day.getByRole("button", { name: "Toggle Thu 24 details" });
  await day.hover();
  await toggle.click();
  await expect(page.getByText("Thursday 24 December")).toBeVisible();
  await expect(entries(page).locator("tr[data-item]")).toHaveCount(1);
  await entry(page, 0, "start").focus();
  await type(page, "9", "Tab");
  await expect(entry(page, 0, "end")).toBeFocused();
  await type(page, "12", "Tab");
  await expect(entry(page, 0, "end")).toHaveText("12:00");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(day).toHaveText("3:00");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(entries(page)).toHaveCount(0);

  // Change the same day from the week, then open the day again.
  await expandFirst(page);
  await entry(page, 3, "end").focus();
  await type(page, "13", "Enter");
  await expect(entry(page, 3, "end")).toHaveText("13:00");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(day).toHaveText("4:00");
  await day.hover();
  await toggle.click();
  await expect(entries(page).locator("tr[data-item]")).toHaveCount(1);
  await expect(entry(page, 0, "end")).toHaveText("13:00");
});

test("drafts that cannot be saved stay and say why", async ({ page }) => {
  await openCase(page, "drafts");
  await cell(page, 1, "item").dblclick();
  await type(page, "Rejected", "Enter");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert")).toHaveText("Name is taken.");
  await expect(cell(page, 1, "item")).toHaveText("Rejected");
  await cell(page, 1, "item").hover();
  await expect(tip(page)).toHaveText("Was Order 1");
  await cell(page, 1, "item").dblclick();
  await type(page, "Renamed", "Enter");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("unsaved change")).toHaveCount(0);
  await expect(cell(page, 1, "item")).toHaveText("Renamed");
});

test("empty columns fold and open again", async ({ page }) => {
  await openCase(page, "folded");
  const folded = page.locator("thead .sg-folded");
  await expect(folded).toHaveCount(2);
  await folded.getByRole("button").first().hover();
  await expect(tip(page)).toContainText("Carrier");
  await folded.getByRole("button").first().click();
  await expect(folded).toHaveCount(1);
  await cell(page, 1, "carrier").dblclick();
  await type(page, "Bike", "Enter");
  await expect(cell(page, 1, "carrier")).toHaveText("Bike");
  await page.locator("thead").getByText("Carrier").hover();
  await expect(tip(page)).toContainText("Who brings the order");
  await page.keyboard.press("Escape");
});

test("a range adds up, copies, pastes, fills and undoes", async ({ page }) => {
  await open(page, "sheet.html?solo");
  await drag(page, [1, "jan"], [2, "feb"]);
  const bar = page.locator(".sg-sheet-bar");
  await expect(bar).toContainText("2 × 2 cells");
  await expect(bar).toContainText("€16,000.00");
  expect(await clipboard(page, "copy")).toBe("1500\t3000\n5000\t6500");

  // Pulling the corner continues the series.
  await drag(page, [1, "jan"], [2, "jan"]);
  const corner = (await cell(page, 2, "jan").boundingBox())!;
  const last = (await cell(page, 5, "jan").boundingBox())!;
  await page.mouse.move(
    corner.x + corner.width - 3,
    corner.y + corner.height - 3,
  );
  await page.mouse.down();
  await page.mouse.move(last.x + 30, last.y + 12, { steps: 5 });
  await expect(page.locator("td[data-fill]")).toHaveCount(3);
  await page.mouse.up();
  await expect(cell(page, 5, "jan")).toHaveText("€15,500.00");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cell(page, 5, "jan")).toHaveText("—");

  // Locked and invalid cells are left out and counted.
  await cell(page, 3, "jun").focus();
  await clipboard(page, "paste", "700\t1\t2\n-5\t1\t2\n");
  await expect(cell(page, 3, "jun")).toHaveText("€700.00");
  await expect(cell(page, 4, "jun")).toHaveText("€8,500.00");
  await expect(bar.locator(".sg-sheet-skipped")).toContainText("5");

  await cell(page, 1, "jan").focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(bar).toContainText("2 × 2 cells");
  await page.keyboard.press("Delete");
  await expect(cell(page, 2, "feb")).toHaveText("—");
});

test("two tabs share edits, cursors and undo", async ({ page, context }) => {
  const other = await context.newPage();
  await other.route("http://grid.test/**", (route) =>
    route.fulfill({
      path: "apps/playground/dist" + new URL(route.request().url()).pathname,
    }),
  );
  await open(page, "sheet.html?solo");
  await open(other, "sheet.html?solo");
  await expect(page.locator(".sg-people button")).toHaveCount(1);
  await cell(other, 2, "feb").focus();
  await expect(cell(page, 2, "feb").locator(".sg-peer")).toBeVisible();
  await type(other, "1234", "Enter");
  await expect(cell(page, 2, "feb")).toContainText("€1,234.00");
  await cell(other, 2, "feb").focus();
  await other.keyboard.press("ControlOrMeta+z");
  await expect(cell(page, 2, "feb")).toContainText("€6,500.00");
  await other.close();
});

test("a live table stays usable while thousands of cells change", async ({
  page,
}) => {
  await open(page, "live.html");
  const output = cell(page, 1, "output");
  const before = await output.textContent();
  await expect(output).not.toHaveText(before!, { timeout: 10_000 });
  // Only rows in view exist, whatever the size of the feed.
  expect(await page.locator("tr[data-item]").count()).toBeLessThan(60);
  await page.getByRole("button", { name: "Now °C", exact: true }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  // Once updates stop, the order settles on the last values.
  await expect
    .poll(async () => {
      const shown = await page
        .locator("td[data-key=temperature]")
        .allTextContents();
      return shown.every((text, i) => !i || +shown[i - 1] <= +text);
    })
    .toBe(true);
});

test("a live table scrolls without gaps or moving columns", async ({
  page,
}) => {
  await open(page, "live.html");
  const result = await page.locator(".sg-scroll").evaluate(async (box) => {
    const widths = () =>
      [...box.querySelectorAll("thead th")]
        .map((th) => Math.round(th.getBoundingClientRect().width))
        .join();
    const before = widths();
    let gaps = 0;
    let moved = 0;
    for (let i = 0; i < 40; i++) {
      box.scrollTop += 900;
      await new Promise(requestAnimationFrame);
      await new Promise((done) => setTimeout(done));
      const { left, top, height } = box.getBoundingClientRect();
      const middle = document.elementFromPoint(left + 40, top + height / 2);
      if (!middle?.closest("tr[data-item]")) gaps++;
      if (widths() !== before) moved++;
    }
    return { gaps, moved, scrolled: box.scrollTop };
  });
  expect(result).toEqual({ gaps: 0, moved: 0, scrolled: 36_000 });
});

test("bars and lines in a live table redraw in place", async ({ page }) => {
  await open(page, "live.html");
  const same = await page
    .locator("tr[data-item]")
    .first()
    .evaluate(async (row) => {
      const bar = row.querySelector(".sg-meter");
      const line = row.querySelector(".sg-spark");
      const before = line?.outerHTML;
      for (let i = 0; i < 100 && line?.outerHTML === before; i++)
        await new Promise((done) => setTimeout(done, 100));
      return {
        changed: line?.outerHTML !== before,
        kept:
          !!bar &&
          bar === row.querySelector(".sg-meter") &&
          line === row.querySelector(".sg-spark"),
      };
    });
  expect(same).toEqual({ changed: true, kept: true });
});

test("the footer claims no total while rows load or fail", async ({ page }) => {
  await open(page, "states.html?case=loading");
  const footer = page.locator(".sg-pagination");
  await expect(footer).toBeVisible();
  await expect(footer).not.toContainText("0 rows");
  await expect(footer).not.toContainText("Page 1");
  await open(page, "states.html?case=error");
  await expect(page.getByText("Unable to load data")).toBeVisible();
  await expect(footer).not.toContainText("0 rows");
});
