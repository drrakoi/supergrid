import { expect, test } from "./fixtures.js";

for (const page of ["timesheet", "sheet", "live", "index", "states"])
  test(`the theme switch reaches every table on ${page}`, async ({
    page: tab,
  }) => {
    await tab.emulateMedia({ colorScheme: "dark" });
    await tab.goto(`http://grid.test/${page}.html`);
    const themes = () =>
      tab
        .locator(".sg-root")
        .evaluateAll((all) => [
          ...new Set(all.map((root) => getComputedStyle(root).colorScheme)),
        ]);
    const choose = (name: string) =>
      tab.getByRole("banner").getByText(name, { exact: true }).click();
    await expect.poll(themes).toEqual(["dark"]);
    await choose("Light");
    await expect.poll(themes).toEqual(["light"]);
    await tab.emulateMedia({ colorScheme: "light" });
    await choose("Dark");
    await expect.poll(themes).toEqual(["dark"]);
  });
