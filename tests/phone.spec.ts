import { expect, openCustomers, test } from "./fixtures.js";

test.use({ viewport: { width: 390, height: 800 } });

test("a phone shows the main action and puts the others in a menu", async ({
  page,
}) => {
  await openCustomers(page);
  const heading = page.locator("main > .sg-grid > .sg-heading");
  const button = (name: string) =>
    heading.getByRole("button", { name, exact: true });
  await expect(button("Add customer")).toBeVisible();
  await expect(button("Export")).toHaveCount(0);
  const title = (await heading.locator(".sg-title").boundingBox())!;
  const add = (await button("Add customer").boundingBox())!;
  expect(
    Math.abs(title.y + title.height / 2 - add.y - add.height / 2),
  ).toBeLessThan(3);

  await button("More actions").click();
  await expect(
    page.getByRole("menuitem", { name: "Export all rows as CSV" }),
  ).toBeVisible();
  await page.getByRole("menuitem", { name: "Collapse all" }).click();
  await expect(page.locator(".sg-relations")).toHaveCount(0);
});

test("the selection bar fits one line and never hides the last rows", async ({
  page,
}) => {
  await openCustomers(page);
  await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
  const bar = page.locator(".sg-floating > .sg-bulk-bar");
  await expect(bar).toBeInViewport({ ratio: 1 });
  expect((await bar.boundingBox())!.height).toBeLessThan(60);

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(async () => {
      const pages = page.locator("main > .sg-grid > .sg-pagination");
      const { y, height } = (await pages.boundingBox())!;
      return (await bar.boundingBox())!.y - y - height;
    })
    .toBeGreaterThanOrEqual(0);
});
