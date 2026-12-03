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

  const search = page.getByRole("searchbox", { name: "Search files" });
  const searchTrigger = page.getByRole("button", { name: "Search files" });
  await expect(search).toHaveCount(0);
  await expect(searchTrigger).toBeVisible();
  await page.keyboard.press("Control+f");
  await expect(search).toBeFocused();
  await search.fill("budget");
  await expect(page.getByRole("link", { name: "Team budget.csv" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await search.fill("budget");
  await page.keyboard.press("Escape");
  await expect(search).toHaveCount(0);
  await expect(searchTrigger).toBeFocused();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toBeVisible();
  await searchTrigger.click();
  await expect(search).toBeFocused();
  await page.getByRole("combobox", { name: "Filter by file type" }).focus();
  await page.keyboard.press("Meta+f");
  await expect(search).toBeFocused();
  const closeSearch = page.getByRole("button", { name: "Close search", exact: true });
  await expect(closeSearch).toHaveText("Close");
  await closeSearch.click();
  await page.getByRole("combobox", { name: "Filter by file type" }).selectOption("pdf");
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});

test("aligns independent filters and keeps the page within the viewport", async ({ page }) => {
  await page.goto("/dashboard/files");
  const format = page.getByRole("combobox", { name: "Filter by file type" });
  const sort = page.getByRole("combobox", { name: "Sort files" });
  const layout = page.getByRole("group", { name: "File layout" });
  const [a, b, c] = await Promise.all([format.boundingBox(), sort.boundingBox(), layout.boundingBox()]);
  expect(a!.y + a!.height / 2).toBeCloseTo(b!.y + b!.height / 2, 0);
  expect(b!.y + b!.height / 2).toBeCloseTo(c!.y + c!.height / 2, 0);
  expect(a!.x + a!.width).toBeLessThan(b!.x);
  expect(b!.x + b!.width).toBeLessThan(c!.x);
  await expect(format).toHaveCSS("border-top-left-radius", "999px");
  await expect(page.getByRole("searchbox", { name: "Search files" })).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 650 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("keeps upload and files hidden when workspace access is denied", async ({ page }) => {
  await page.goto("/dashboard/files?access-denied");
  await expect(page.getByRole("heading", { name: "Workspace unavailable" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Project brief.pdf" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Upload file" })).toHaveCount(0);
});

test("shows a steady workspace loader and stops it for reduced motion", async ({ page }) => {
  await page.goto("/dashboard/files?auth-pending");
  const status = page.getByRole("status").filter({ hasText: "Loading workspace…" });
  const spinner = status.locator(".workspace-spinner");
  await expect(status).toBeVisible();
  await expect(spinner).toHaveCSS("animation-duration", "1.4s");
  await expect(spinner).toHaveCSS("animation-timing-function", "linear");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(spinner).toHaveCSS("animation-name", "none");
});

test("keeps the mobile dashboard content in place when loading finishes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/files?auth-pending");
  await page.evaluate(() => document.fonts.ready);
  const loader = await page.locator(".workspace-loading").boundingBox();
  expect(loader).not.toBeNull();

  await page.goto("/dashboard/files?empty");
  await page.evaluate(() => document.fonts.ready);
  const ready = page.getByRole("heading", { name: "Your workspace is ready" });
  await expect(ready).toBeVisible();
  const panel = await page.locator(".file-empty").boundingBox();
  expect(panel?.y).toBeCloseTo(loader!.y, 0);
  expect(panel?.height).toBeCloseTo(loader!.height, 0);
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
  let firstUploadId: string | undefined;
  await page.route("**/files/upload", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["x-workspace-id"]).toBe("org_fixture");
    expect(route.request().postData()).toBe("item,qty\nPencil,2");
    const uploadId = route.request().headers()["x-upload-id"];
    expect(uploadId).toMatch(/^[0-9a-f-]{36}$/i);
    if (attempts === 0) firstUploadId = uploadId;
    else expect(uploadId).toBe(firstUploadId);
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

test("keeps the actual PNG extension when uploading with a short name", async ({ page }) => {
  await page.goto("/dashboard/files");
  await page.getByRole("button", { name: "Upload file" }).click();
  const dialog = page.getByRole("dialog", { name: "Upload a file" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK/oAAAAASUVORK5CYII=", "base64");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "profile.png", mimeType: "image/png", buffer: png });
  let attempts = 0;
  await page.route("**/files/upload", async (route) => {
    attempts++;
    expect(route.request().headers()["x-file-name"]).toBe("nn.png");
    expect(route.request().postDataBuffer()).toEqual(png);
    await route.fulfill({ status: 201, json: { id: "uploaded-png" } });
  });
  const trigger = dialog.getByRole("button", { name: "Rename file" });
  await trigger.click();
  const rename = page.getByRole("dialog", { name: "Rename file" });
  const name = rename.getByRole("textbox", { name: "File name" });
  await expect(name).toBeFocused();
  await name.fill("discarded");
  await rename.getByRole("button", { name: "Cancel" }).click();
  await expect(trigger).toBeFocused();
  await expect(dialog.getByText("profile.png", { exact: true })).toBeVisible();

  await trigger.click();
  await name.fill("nn.pdf");
  await rename.getByRole("button", { name: "Save name" }).click();
  await expect(rename.getByRole("alert")).toHaveText("Use the .png extension for this file.");
  expect(attempts).toBe(0);

  await name.fill("nn");
  await name.press("Enter");
  await expect(rename).toHaveCount(0);
  await expect(dialog.getByText("nn.png", { exact: true })).toBeVisible();
  expect(attempts).toBe(0);
  await dialog.getByRole("button", { name: "Upload file" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("nn.png", { exact: true })).toBeVisible();
  expect(attempts).toBe(1);
});

test("aligns the workspace and gives the sidebar the full viewport height", async ({ page, isMobile }) => {
  await page.goto("/dashboard/files");
  const heading = page.getByRole("heading", { name: "All files", exact: true });
  const toggle = page.getByRole("button", { name: isMobile ? "Open sidebar" : "Collapse sidebar" });
  await expect(toggle).toBeVisible();
  const button = (await toggle.boundingBox())!;
  expect((await heading.boundingBox())!.x).toBeCloseTo(button.x, 0);
  await expect(page.locator("header").getByRole("button", { name: "Search files" })).toBeVisible();
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  const sidebar = page.locator("#dashboard-sidebar");

  if (isMobile) {
    await expect(sidebar).toBeHidden();
    await toggle.click();
    const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link")).toHaveCount(3);
    await expect(drawer).not.toContainText(/Private library|Personal workspace/);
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
  await expect(sidebar.getByRole("link")).toHaveCount(3);
  await expect(sidebar).not.toContainText(/Private library|Personal workspace/);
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

test("renders aligned, color-coded file artwork in both themes", async ({ page, request }) => {
  const expectedFormats = [
    ["Project brief.pdf", "PDF", "/pdf-icon.svg", "rgb(187, 36, 49)", "rgb(255, 115, 124)"],
    ["Team budget.csv", "CSV", "/CSV.svg", "rgb(22, 115, 70)", "rgb(98, 217, 151)"],
    ["Moodboard.png", "PNG", "/file-image.svg", "rgb(36, 95, 187)", "rgb(128, 180, 255)"],
    ["Workshop.photo.JPEG", "JPEG", "/file-image.svg", "rgb(36, 95, 187)", "rgb(128, 180, 255)"],
  ];

  await page.goto("/dashboard/files");
  for (const artwork of new Set(expectedFormats.map(([, , path]) => path))) {
    const response = await request.get(artwork);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
  }

  for (const theme of ["Light", "Dark"]) {
    if (theme === "Dark") await page.getByRole("button", { name: "Switch to Dark mode" }).click();
    for (const [name, format, artwork, lightColor, darkColor] of expectedFormats) {
      const row = page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
      const badge = row.getByRole("img", { name: `${format} file`, exact: true });
      await expect(badge).toBeVisible();
      await expect(badge).toHaveText("");
      await expect(badge).toHaveCSS("color", theme === "Dark" ? darkColor : lightColor);
      await expect(badge).toHaveCSS("width", "40px");
      await expect(badge).toHaveCSS("height", "40px");
      await expect(badge.locator(".file-glyph-artwork")).toHaveCSS("mask-image", new RegExp(`${artwork.replace(".", "\\.")}"\\)$`));
    }
  }
});

test("remembers explicit light and dark choices and themes each file format", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/dashboard/files");
  await page.getByRole("button", { name: "Switch to Dark mode" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Grid view" }).click();
  const formats = [
    ["Project brief.pdf", "PDF", "rgb(197, 74, 91)", "rgb(187, 49, 67)"],
    ["Team budget.csv", "CSV", "rgb(67, 141, 94)", "rgb(39, 134, 81)"],
    ["Moodboard.png", "Image", "rgb(70, 121, 201)", "rgb(42, 101, 198)"],
  ];
  for (const [name, format, darkColor] of formats) {
    const tile = page.getByRole("article").filter({ has: page.getByRole("link", { name }) });
    await expect(tile.getByText(format, { exact: true })).toBeVisible();
    await expect(tile.locator(".library-folder-front")).toBeVisible();
    await expect(tile.locator(".library-folder")).toHaveCSS("height", "113px");
    expect(await tile.locator(".library-folder").evaluate((folder) =>
      getComputedStyle(folder, "::before").backgroundColor)).toBe(darkColor);
    if (format === "Image") {
      const thumbnail = tile.locator(".library-folder-preview img");
      await expect(thumbnail).toHaveAttribute("src", /\/api\/files\/moodboard/);
      await expect(thumbnail).toHaveAttribute("loading", "lazy");
    }
  }

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Switch to Light mode" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.getByRole("button", { name: "Switch to Dark mode" })).toBeVisible();
  for (const [name, , , lightColor] of formats) {
    const tile = page.getByRole("article").filter({ has: page.getByRole("link", { name }) });
    expect(await tile.locator(".library-folder").evaluate((folder) =>
      getComputedStyle(folder, "::before").backgroundColor)).toBe(lightColor);
  }
});

test("keeps glass folders, filenames and actions aligned across viewport widths", async ({ page }) => {
  await page.goto("/dashboard/files");
  await page.getByRole("button", { name: "Grid view" }).click();
  const tiles = page.getByRole("article");
  await expect(tiles).toHaveCount(5);

  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 780 });
    const layout = await tiles.evaluateAll((cards) => cards.map((card) => {
      const tile = card.getBoundingClientRect();
      const folder = card.querySelector(".library-folder")!.getBoundingClientRect();
      const label = card.querySelector(".file-title a")!.getBoundingClientRect();
      const action = card.querySelector("button")!.getBoundingClientRect();
      return { tile, folder, label, action };
    }));
    const first = layout[0];
    for (const { tile, folder, label, action } of layout) {
      const center = tile.x + tile.width / 2;
      expect(folder.x + folder.width / 2).toBeCloseTo(center, 0);
      expect(label.x + label.width / 2).toBeCloseTo(center, 0);
      expect(label.y - folder.bottom).toBeCloseTo(first.label.y - first.folder.bottom, 0);
      expect(action.right).toBeLessThanOrEqual(tile.right);
      expect(action.top).toBeCloseTo(tile.top, 0);
    }
    if (width >= 360) expect(layout[1].tile.y).toBeCloseTo(first.tile.y, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
