import { expect, test, type Page } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:3218" });

async function openLibrary(page: Page, mobile: boolean, name: string) {
  if (mobile) await page.getByRole("button", { name: "Open sidebar" }).click();
  await page.getByRole("navigation", { name: "Library", exact: true }).getByRole("link", { name }).click();
}

test("uses keyboard search, type filters and grid layout in the workspace", async ({ page }) => {
  await page.goto("/dashboard/files");
  await expect(page.getByRole("heading", { name: "All files" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toBeVisible();

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Search files" });
  await expect(search).toBeFocused();
  await search.fill("budget");
  await expect(page.getByRole("link", { name: "Team budget.csv" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByRole("combobox", { name: "Filter by file type" }).selectOption("pdf");
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});

test("exposes owner-only actions and completes the Trash and restore flow", async ({ page, isMobile }) => {
  await page.goto("/dashboard/files");
  await page.getByRole("button", { name: "Actions for Team budget.csv" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Move to Trash" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Actions for Project brief.pdf" }).click();
  await page.getByRole("menuitem", { name: "Move to Trash" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("30 days");
  await confirm.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toHaveCount(0);

  await openLibrary(page, isMobile, "Trash");
  await expect(page.getByText("Project brief.pdf")).toBeVisible();
  await page.getByRole("button", { name: /Restore Project brief.pdf/ }).click();
  await expect(page.getByRole("heading", { name: "Trash is empty" })).toBeVisible();

  await openLibrary(page, isMobile, "Favorites");
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toBeVisible();
});

test("shows upload validation and recovers from a failed upload", async ({ page }) => {
  await page.goto("/dashboard/files");
  await page.getByRole("button", { name: "Upload file" }).click();
  const dialog = page.getByRole("dialog", { name: "Upload a file" });
  const picker = dialog.locator('input[type="file"]');
  await picker.setInputFiles({ name: "note.html", mimeType: "text/html", buffer: Buffer.from("hello") });
  await expect(dialog.getByRole("alert")).toContainText("Choose a non-empty PDF");

  await picker.setInputFiles({ name: "Inventory.csv", mimeType: "text/csv", buffer: Buffer.from("item,qty\nPencil,2") });
  let attempts = 0;
  await page.route("**/files/upload", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["x-workspace-id"]).toBe("org_fixture");
    expect(route.request().postData()).toBe("item,qty\nPencil,2");
    attempts++;
    await route.fulfill(attempts === 1
      ? { status: 500, json: { message: "Unable to save the file. Try again." } }
      : { status: 201, json: { id: "inventory" } });
  });

  await dialog.getByRole("button", { name: "Upload file" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Unable to save the file. Try again.");
  await dialog.getByRole("button", { name: "Upload file" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("File uploaded", { exact: true })).toBeVisible();
});

test("aligns the workspace and gives the sidebar the full viewport height", async ({ page, isMobile }) => {
  await page.goto("/dashboard/files");
  const heading = page.getByRole("heading", { name: "All files", exact: true });
  const toggle = page.getByRole("button", { name: isMobile ? "Open sidebar" : "Collapse sidebar" });
  await expect(toggle).toBeVisible();
  const button = (await toggle.boundingBox())!;
  expect((await heading.boundingBox())!.x).toBeCloseTo(button.x, 0);
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  const sidebar = page.locator("#dashboard-sidebar");

  if (isMobile) {
    await expect(sidebar).toBeHidden();
    await toggle.click();
    const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
    await expect(drawer).toBeVisible();
    expect((await drawer.boundingBox())!.y).toBe(0);
    expect((await drawer.boundingBox())!.height).toBe(viewportHeight);
    await drawer.getByRole("link", { name: "Favorites" }).click();
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: "Favorites", exact: true })).toBeVisible();
    await toggle.click();
    await drawer.getByRole("button", { name: "Close" }).click();
    await expect(toggle).toBeFocused();
    return;
  }

  expect((await sidebar.boundingBox())!.y).toBe(0);
  expect((await sidebar.boundingBox())!.height).toBe(viewportHeight);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  const expand = page.getByRole("button", { name: "Expand sidebar" });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expect(sidebar.getByRole("link", { name: "All files" })).toBeVisible();
  await expect(sidebar.getByText("All files")).toBeHidden();
  expect((await sidebar.boundingBox())!.height).toBe(viewportHeight);

  await page.goto("/dashboard/favourites");
  await expect(expand).toBeVisible();
  await expand.click();
  await expect(sidebar.getByRole("link", { name: "Favorites" })).toHaveAttribute("aria-current", "page");
  await expect(sidebar.getByText("Favorites")).toBeVisible();
});

test("remembers explicit light and dark choices and themes each file format", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/dashboard/files");
  const appearance = page.getByRole("button", { name: "Appearance" });
  await appearance.click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Grid view" }).click();
  for (const [name, format] of [["Project brief.pdf", "PDF"], ["Team budget.csv", "CSV"], ["Moodboard.png", "Image"]]) {
    const tile = page.getByRole("article").filter({ has: page.getByRole("link", { name }) });
    await expect(tile.getByText(format, { exact: true })).toBeVisible();
  }

  await page.emulateMedia({ colorScheme: "dark" });
  await appearance.click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await appearance.click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(2);
});
