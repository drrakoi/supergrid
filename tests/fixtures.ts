import { test as base, expect, type Page } from "@playwright/test";

/** Serve the built playground and fail a test on any page error. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      await page.route("http://grid.test/**", (route) =>
        route.fulfill({
          path:
            "apps/playground/dist" + new URL(route.request().url()).pathname,
        }),
      );
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export const openCustomers = (page: Page) =>
  page.goto("http://grid.test/index.html");

export const openCase = (page: Page, name: string) =>
  page.goto("http://grid.test/states.html?case=" + name);

export { expect };
