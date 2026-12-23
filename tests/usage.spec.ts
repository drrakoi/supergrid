import { expect, openCase, test } from "./fixtures.js";

test("every state explains how to use it", async ({ page }) => {
  await openCase(page, "server");
  const links = page.getByRole("navigation", { name: "States" });
  for (const name of await links.getByRole("link").allTextContents()) {
    await openCase(page, name);
    const usage = page.getByRole("region", { name: "How to use it" });
    await expect(usage.getByRole("paragraph")).not.toBeEmpty();
    await expect(usage.getByLabel(`Code of ${name}.tsx`)).toContainText(
      "@supergrid/react",
    );
  }
});

test("an example can be copied", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => void (document.title = text),
      },
    }),
  );
  await openCase(page, "drafts");
  const copy = page.getByRole("button", { name: "Copy drafts.tsx" });
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(page).toHaveTitle(/mode: "draft"/);
});
