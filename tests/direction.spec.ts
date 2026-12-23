import type { Page } from "@playwright/test";
import { expect, openCase, test } from "./fixtures.js";

const cell = (page: Page, row: number, key: string) =>
  page.locator(`td[data-row="${row}"][data-key="${key}"]`).first();
const box = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!;
const turn = (page: Page, dir: string) =>
  page.evaluate((value) => (document.documentElement.dir = value), dir);

test("a table follows the direction of the page", async ({ page }) => {
  await openCase(page, "translated");
  const root = page.locator(".sg-grid");
  await expect(root).toHaveAttribute("data-dir", "ltr");
  const order = async () =>
    (await cell(page, 1, "item").boundingBox())!.x -
    (await cell(page, 1, "placed").boundingBox())!.x;
  expect(await order()).toBeLessThan(0);
  await turn(page, "rtl");
  await expect(root).toHaveAttribute("data-dir", "rtl");
  expect(await order()).toBeGreaterThan(0);

  // Left is next from right to left.
  await cell(page, 1, "item").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, 1, "status")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 1, "item")).toBeFocused();
});

test("text keeps its own order from right to left", async ({ page }) => {
  await openCase(page, "server");
  await turn(page, "rtl");
  await expect(cell(page, 1, "placed")).toHaveText("15 Jan 2026");
  const [day, year] = await cell(page, 1, "placed").evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const text = walker.nextNode()!;
    return [0, text.textContent!.length - 1].map((at) => {
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range.getBoundingClientRect().left;
    });
  });
  expect(day).toBeLessThan(year);
});

test("fixed columns, resizing and scrollbars mirror", async ({ page }) => {
  await page.goto("http://grid.test/sheet.html?solo");
  await turn(page, "rtl");
  const frame = await box(page, ".sg-frame");
  const name = page.locator("th", { hasText: "Activity" });
  const before = (await name.boundingBox())!;
  expect(before.x + before.width).toBeCloseTo(frame.x + frame.width - 1, 0);

  // The handle sits on the left edge, so dragging left makes it wider.
  const handle = (await name.locator("[role=separator]").boundingBox())!;
  await page.mouse.move(handle.x + 4, handle.y + 10);
  await page.mouse.down();
  await page.mouse.move(handle.x - 36, handle.y + 10, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await name.boundingBox())!.width))
    .toBeGreaterThan(before.width + 35);

  const bar = await box(page, '.sg-bar[data-axis="y"]');
  expect(bar.x).toBeLessThan(frame.x + 4);
});

test("scrollbars drag, jump and stay between header and totals", async ({
  page,
}) => {
  // Room to drag past the end of the bar.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("http://grid.test/live.html");
  await page.getByRole("button", { name: "Pause" }).click();
  const scroll = page.locator(".sg-scroll");
  const top = () => scroll.evaluate((element) => element.scrollTop);
  const bar = await box(page, '.sg-bar[data-axis="y"]');
  const head = await box(page, "thead");
  const foot = await box(page, "tfoot");
  expect(bar.y).toBeGreaterThanOrEqual(head.y + head.height);
  expect(bar.y + bar.height).toBeLessThanOrEqual(foot.y);

  const x = bar.x + bar.width / 2;
  await page.mouse.move(x, bar.y + 10);
  await page.mouse.down();
  await page.mouse.move(x, bar.y + bar.height + 50, { steps: 5 });
  await page.mouse.up();
  await cell(page, 100_000, "name").scrollIntoViewIfNeeded();
  await expect(cell(page, 100_000, "name")).toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0));

  await page.mouse.click(x, bar.y + bar.height / 2);
  const range = await scroll.evaluate(
    (element) => element.scrollHeight - element.clientHeight,
  );
  expect((await top()) / range).toBeCloseTo(0.5, 1);

  // The wheel works over the bar too.
  const middle = await top();
  await page.mouse.wheel(0, 300);
  await expect.poll(top).toBeGreaterThan(middle + 200);
});

test("updating shows a line in the frame that fades when done", async ({
  page,
}) => {
  await openCase(page, "fetching");
  const line = await box(page, ".sg-fetch");
  const view = await box(page, ".sg-frame");
  expect(line.x).toBeGreaterThanOrEqual(view.x);
  expect(line.x + line.width).toBeLessThanOrEqual(view.x + view.width);

  await openCase(page, "server");
  await expect(cell(page, 1, "item")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator("table[data-stale]")).toBeAttached();
  await expect(cell(page, 11, "item")).toBeVisible();
  await expect(page.locator("table[data-stale]")).toHaveCount(0);
  await expect(page.locator(".sg-fetch")).toHaveCount(0);
});
