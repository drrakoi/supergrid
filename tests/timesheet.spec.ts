import type { Page } from "@playwright/test";
import { expect, openCase, openCustomers, test } from "./fixtures.js";

const openTimesheet = (page: Page) =>
  page.goto("http://grid.test/timesheet.html");
const cell = (page: Page, row: number, day: string) =>
  page.locator(`td[data-row="${row}"][data-key="${day}"]`);
const group = (page: Page, name: string) =>
  page.locator("tr.sg-group", { hasText: name });

async function setDensity(page: Page, name: string) {
  await page.getByRole("button", { name: "View", exact: true }).first().click();
  await page.getByRole("combobox", { name: "Density" }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await page.keyboard.press("Escape");
}

/** The smallest distance between any text and the line above or below it. */
const clearance = (page: Page) =>
  page
    .locator("main > .sg-grid > .sg-frame > .sg-scroll > table")
    .evaluate((table) => {
      let smallest = Infinity;
      for (const box of table.querySelectorAll(
        ":scope > :is(tbody, tfoot) > tr > td",
      )) {
        // Controls without text are centred on their own.
        if (box.querySelector("table") || !box.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(box);
        const outer = box.getBoundingClientRect();
        for (const text of range.getClientRects())
          if (text.height)
            smallest = Math.min(
              smallest,
              text.top - outer.top,
              outer.bottom - text.bottom,
            );
      }
      return smallest;
    });

test("typing fills a week and updates every total", async ({ page }) => {
  await openTimesheet(page);
  const day = "2026-12-24";
  await cell(page, 1, day).focus();
  await page.keyboard.type("7.5");
  await page.keyboard.press("Enter");
  await expect(cell(page, 1, day)).toHaveText("7:30");
  // Enter moves down, Tab sideways.
  await expect(cell(page, 2, day)).toBeFocused();
  await page.keyboard.type("1:15");
  await page.keyboard.press("Tab");
  await expect(cell(page, 2, day)).toHaveText("1:15");
  await expect(cell(page, 2, "2026-12-25")).toBeFocused();

  const total = group(page, "Ava Patel").locator('td[data-target="over"]');
  await expect(total).toHaveText("8:45");
  await expect(page.locator("tfoot td", { hasText: "8:45" })).toBeVisible();

  await cell(page, 1, day).focus();
  await page.keyboard.press("Delete");
  await expect(cell(page, 1, day)).toHaveText("—");
  await expect(total).toHaveCount(0);
});

test("a slow frame after an edit does not take the focus back", async ({
  page,
}) => {
  await openTimesheet(page);
  const day = "2026-12-24";
  await cell(page, 1, day).focus();
  await page.keyboard.type("7.5");
  await page.evaluate(() => {
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(performance.now()), 300);
  });
  await page.keyboard.press("Enter");
  await expect(cell(page, 2, day)).toBeFocused();
  await cell(page, 1, day).focus();
  await page.waitForTimeout(500);
  await expect(cell(page, 1, day)).toBeFocused();
});

test("a day over 24 hours is refused", async ({ page }) => {
  await openTimesheet(page);
  await cell(page, 1, "2026-12-24").focus();
  await page.keyboard.type("25");
  await page.keyboard.press("Enter");
  await expect(page.getByText("A day has at most 24 hours")).toBeVisible();
});

test("approved time is locked", async ({ page }) => {
  await openTimesheet(page);
  await page.getByRole("checkbox", { name: "Select 1", exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(cell(page, 1, "status")).toHaveText("Approved");
  await cell(page, 1, "2026-12-21").focus();
  await page.keyboard.type("9");
  await expect(cell(page, 1, "2026-12-21").locator("input")).toHaveCount(0);
  await cell(page, 2, "2026-12-21").focus();
  await page.keyboard.type("9");
  await expect(cell(page, 2, "2026-12-21").locator("input")).toHaveValue("9");
});

test("weeks switch, and last week can be copied", async ({ page }) => {
  await openTimesheet(page);
  await expect(page.getByText("Week 52")).toBeVisible();
  await expect(cell(page, 1, "2026-12-24")).toHaveText("—");
  await page.getByRole("button", { name: "Copy last week" }).click();
  await expect(cell(page, 1, "2026-12-24")).toHaveText("4:15");
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page.getByText("Week 51")).toBeVisible();
  await expect(cell(page, 1, "2026-12-17")).toHaveText("4:15");
});

test("names stay in view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openTimesheet(page);
  await page
    .locator("main > .sg-grid > .sg-frame > .sg-scroll")
    .evaluate((element) => (element.scrollLeft = 400));
  for (const name of [
    group(page, "Ava Patel").getByText("Ava Patel"),
    page.getByText("Discovery"),
    page.getByText("Week 52"),
  ])
    await expect(name).toBeInViewport({ ratio: 1 });
});

test("text keeps clear of the lines in every density", async ({ page }) => {
  const heights: number[] = [];
  for (const [density, room] of [
    ["Compact", 4],
    ["Default", 5],
    ["Comfortable", 7],
    ["Spacious", 9],
  ] as const) {
    for (const open of [openTimesheet, openCustomers]) {
      await open(page);
      await setDensity(page, density);
      expect(await clearance(page), density).toBeGreaterThanOrEqual(room);
    }
    heights.push(
      (await page.locator("tbody > tr").last().boundingBox())!.height,
    );
  }
  expect(heights).toEqual([...heights].sort((a, b) => a - b));
  expect(new Set(heights).size).toBe(4);
});

test("automatic density follows the width of the table", async ({ page }) => {
  await openTimesheet(page);
  const root = page.locator("main > .sg-grid");
  for (const [width, density] of [
    [1280, /comfortable/],
    [900, /default/],
    [390, /compact/],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(root).toHaveClass(density);
  }
});

test("labels are translated", async ({ page }) => {
  await openCase(page, "translated");
  await expect(page.getByPlaceholder("Suchen…")).toBeVisible();
  await expect(page.getByText("Zeilen pro Seite")).toBeVisible();
  await expect(page.getByText(/^Seite 1 von/)).toBeVisible();
});

test("the headless hook drives custom markup", async ({ page }) => {
  await openCase(page, "headless");
  await expect(page.locator(".sg-root table")).toHaveCount(0);
  await expect(page.locator("main li")).toHaveCount(6);
  await page.getByLabel("Search cards").fill("Order 60");
  await expect(page.locator("main li")).toHaveCount(1);
});

test("styles of the host page do not change the layout", async ({ page }) => {
  await openTimesheet(page);
  const measure = () =>
    page.locator("main > .sg-grid").evaluate((root) =>
      [
        ...root.querySelectorAll(
          "td, th, button, input, h2, .sg-person, .sg-badge, .sg-checkbox, svg",
        ),
      ].map((element) => {
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return [
          element.tagName,
          Math.round(box.width),
          Math.round(box.height),
          style.fontSize,
          style.fontFamily,
          style.color,
          style.backgroundColor,
        ].join(" ");
      }),
    );
  const before = await measure();
  // The element rules of Bootstrap 4 and Tailwind 3, before the grid's styles.
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.textContent = `
      *, ::before, ::after { box-sizing: border-box; border: 0 solid #e5e7eb; }
      h1, h2, h3 { margin: 0 0 .5rem; font: 500 2rem/1.2 serif; color: red; }
      p { margin: 0 0 1rem; }
      label { display: inline-block; margin-bottom: .5rem; }
      table { border-collapse: collapse; text-indent: 0; }
      th { text-align: inherit; }
      td, th { padding: .75rem; vertical-align: top; }
      small { font-size: 80%; font-weight: 400; }
      svg { display: block; vertical-align: middle; }
      button, input { margin: 0; padding: 0; font-family: inherit; line-height: inherit; }
      button, [type="button"] { background-color: transparent; background-image: none; }
    `;
    document.head.prepend(style);
  });
  const after = await measure();
  expect(after.filter((line, index) => line !== before[index])).toEqual([]);
});

test("corners are continuous, with a rounded fallback", async ({ page }) => {
  await openCustomers(page);
  await page.getByRole("button", { name: "View", exact: true }).first().click();
  const rounded = await page.locator("main").evaluate((main) => ({
    supported: CSS.supports("corner-shape", "squircle"),
    corners: [
      ...main.querySelectorAll(
        ".sg-scroll, .sg-popup, .sg-button, .sg-input-wrap, .sg-segments > button, .sg-checkbox, .sg-badge",
      ),
    ].map((element) => {
      const style = getComputedStyle(element);
      return {
        name: element.className,
        radius: parseFloat(style.borderTopLeftRadius),
        shape: style.getPropertyValue("corner-top-left-shape"),
      };
    }),
  }));
  expect(rounded.corners.filter(({ radius }) => !radius)).toEqual([]);
  if (rounded.supported)
    expect(
      rounded.corners.filter(({ shape }) => /^(round|)$/.test(shape)),
    ).toEqual([]);
});

test("text has at least AA contrast in both themes", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await openTimesheet(page);
    const ratios = await page.locator("main > .sg-grid").evaluate((root) => {
      const canvas = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      })!;
      /** Paint the colors on top of each other and measure the result. */
      const light = (colors: string[]) => {
        for (const color of colors) {
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map(
          (value) => {
            const part = value / 255;
            return part <= 0.04045
              ? part / 12.92
              : ((part + 0.055) / 1.055) ** 2.4;
          },
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return [
        ...root.querySelectorAll(
          "td, th, .sg-badge, .sg-button:enabled, small, .sg-total, .sg-missing",
        ),
      ]
        .filter((element) => element.textContent?.trim())
        .map((element) => {
          const layers: string[] = [];
          for (
            let at: Element | null = element;
            at;
            at = at === document.documentElement ? null : at.parentElement
          )
            layers.unshift(getComputedStyle(at).backgroundColor);
          const back = light(layers);
          const front = light([...layers, getComputedStyle(element).color]);
          return {
            text: element.textContent!.slice(0, 20),
            ratio:
              (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05),
          };
        });
    });
    expect(
      ratios.filter(({ ratio }) => ratio < 4.5),
      colorScheme,
    ).toEqual([]);
  }
});
