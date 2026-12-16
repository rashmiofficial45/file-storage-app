import { expect, test } from "@playwright/test";
import { MAX_UPLOAD_BYTES, TRASH_RETENTION_DAYS } from "../../convex/filePolicy";

test("shows the folder artwork and explains file limits and recovery before sign-up", async ({ page }) => {
  await page.goto("/");
  const artwork = page.locator(".home-hero img");
  await expect(artwork).toBeVisible();
  await expect.poll(() => artwork.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  await page.getByRole("navigation", { name: "Footer navigation" }).getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/#faq$/);
  const faq = page.locator("#faq");
  const formats = faq.getByText("Which files can I upload?");
  await formats.focus();
  await page.keyboard.press("Enter");
  await expect(faq.getByText(new RegExp(`PDF.*CSV.*PNG.*JPEG.*${MAX_UPLOAD_BYTES / 1024 ** 2} MB`))).toBeVisible();
  await faq.getByText("Can I recover a deleted file?").click();
  await expect(faq.getByText(new RegExp(`Trash.*${TRASH_RETENTION_DAYS} days`))).toBeVisible();
});

test("renders the redesigned homepage without horizontal overflow", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Your files, in order." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open your workspace", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Preview library" })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("opens Clerk's sign-in dialog on demand", async ({ page }) => {
  await page.goto("/");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(google).toBeVisible({ timeout: 15_000 });
});

test("filters with the first input typed before preview hydration", async ({ page }) => {
  let releaseScripts!: () => void;
  const pendingScripts = new Promise<void>((resolve) => { releaseScripts = resolve; });
  await page.route(/\/_next\/.*\.js(?:\?|$)/, async (route) => {
    await pendingScripts;
    await route.continue();
  });

  const samples = page.getByRole("region", { name: "Sample documents" });
  const search = samples.getByRole("textbox", { name: "Search sample files" });
  try {
    await page.goto("/#workspace", { waitUntil: "commit" });
    await search.fill("Moodboard");
    await expect(search).toHaveValue("Moodboard");
    await expect(samples.locator(".preview-file")).toHaveCount(6);
  } finally {
    releaseScripts();
  }
  await expect(samples.locator(".preview-file")).toHaveCount(1);
  await expect(samples.getByText("Moodboard.png")).toBeVisible();
  await search.clear();
  await expect(samples.locator(".preview-file")).toHaveCount(6);
});

test("lets keyboard users skip from the header to the main content", async ({ browserName, page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  // WebKit on macOS uses Option+Tab to include links in keyboard navigation.
  await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page).toHaveURL(/#main-content$/);
});

test("opens the preview and lets visitors search and switch sample views", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the preview" }).click();
  await expect(page).toHaveURL(/#workspace$/);
  const window = page.locator(".preview-window");
  const viewport = page.viewportSize()!;
  const box = (await window.boundingBox())!;
  expect(box.width).toBeGreaterThan(viewport.width * 0.9);
  expect(box.height).toBeGreaterThan(viewport.height * 0.85);

  const library = page.getByRole("navigation", { name: "Preview library" });
  await page.getByRole("button", { name: "Hide preview sidebar" }).click();
  await expect(library).toBeHidden();
  await page.getByRole("button", { name: "Show preview sidebar" }).click();
  await expect(library).toBeVisible();
  const samples = page.getByRole("region", { name: "Sample documents" });
  await library.getByRole("button", { name: "Favorites" }).click();
  await expect(samples.getByText("Project brief.pdf")).toBeVisible();
  await expect(samples.getByText("Team budget.csv")).toHaveCount(0);

  await samples.getByRole("textbox", { name: "Search sample files" }).fill("Moodboard");
  await expect(samples.getByText("Moodboard.png")).toBeVisible();
  await expect(samples.getByText("Project brief.pdf")).toHaveCount(0);
  await samples.getByRole("button", { name: "Preview grid view" }).click();
  await expect(samples.getByRole("button", { name: "Preview grid view" })).toHaveAttribute("aria-pressed", "true");

  await samples.getByRole("textbox", { name: "Search sample files" }).clear();
  await library.getByRole("button", { name: "Trash" }).click();
  await expect(samples.getByText("First draft.pdf")).toBeVisible();
});

test("links to real destinations in the homepage footer", async ({ page }) => {
  await page.goto("/");
  for (const href of await page.locator("footer a").evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    expect(href).toBeTruthy();
    if (href?.startsWith("#")) {
      expect(href).not.toBe("#");
      await expect(page.locator(href)).toHaveCount(1);
    }
  }
});

test("offers a way home from an unknown route", async ({ page }) => {
  const response = await page.goto("/missing-file-store-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await page.getByRole("link", { name: "Return home" }).click();
  await expect(page).toHaveURL("/");
});

for (const route of ["files", "favourites", "trash"]) {
  test(`protects the ${route} dashboard for signed-out visitors`, async ({ request }) => {
    const response = await request.get(`/dashboard/${route}`, {
      headers: { accept: "text/html" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);

    const redirect = new URL(response.headers().location, response.url());
    // Clerk development keys can require a handshake before the sign-in page.
    expect(redirect.pathname).toMatch(/^\/(?:v1\/client\/handshake|sign-in)\/?$/);
    const returnUrl = new URL(redirect.searchParams.get("redirect_url") ?? "", response.url());
    expect(returnUrl.origin).toBe(new URL(response.url()).origin);
    expect(returnUrl.pathname).toBe(`/dashboard/${route}`);
  });
}

test("denies signed-out requests for file contents", async ({ request }) => {
  const response = await request.get("/api/files/examplefile?download=1", { maxRedirects: 0 });
  expect(response.status()).toBe(401);
});

test("offers only Light and Dark and remembers the selected appearance", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.getByRole("button", { name: "Switch to Dark mode" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Switch to Light mode" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

test("lets visitors inspect, favorite, trash and restore a file in the preview", async ({ page }) => {
  await page.goto("/#workspace");
  const preview = page.getByRole("region", { name: "Sample documents" });
  const budget = preview.getByRole("button", { name: /^Team budget\.csv/ });
  await budget.focus();
  await page.keyboard.press("Enter");
  const details = preview.getByRole("region", { name: "Sample file details" });
  await expect(details.getByRole("heading", { name: "Team budget.csv" })).toBeVisible();
  await expect(details).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await expect(budget).toBeFocused();
  await page.keyboard.press("Enter");

  const favorite = details.getByRole("button", { name: "Favorite sample" });
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  const library = page.getByRole("navigation", { name: "Preview library" });
  await library.getByRole("button", { name: "Favorites" }).click();
  await expect(budget).toBeVisible();

  await budget.click();
  await details.getByRole("button", { name: "Move sample to Trash" }).click();
  await expect(budget).toHaveCount(0);
  await library.getByRole("button", { name: "Trash" }).click();
  await budget.click();
  await details.getByRole("button", { name: "Restore sample" }).click();
  await expect(budget).toHaveCount(0);
  await library.getByRole("button", { name: "All files" }).click();
  await expect(budget).toBeVisible();
});

test("moves the preview glass highlight with the cursor and honors reduced motion", async ({ page, isMobile }) => {
  test.skip(isMobile, "The cursor highlight is for mouse input.");
  await page.goto("/#workspace");
  const preview = page.locator("#workspace");
  const glint = preview.locator(".preview-glint");
  await preview.hover({ position: { x: 45, y: 25 } });
  await expect(glint).toHaveCSS("opacity", "1");
  const initial = await glint.evaluate((element) => element.style.transform);
  await preview.hover({ position: { x: 180, y: 50 } });
  await expect.poll(() => glint.evaluate((element) => element.style.transform)).not.toBe(initial);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(glint).toBeHidden();
});


test("redirects the legacy public host to the canonical host before authentication", async ({ request }) => {
  const response = await request.get("/dashboard/files?source=legacy", {
    headers: { Host: "file-storage-app-nine.vercel.app", accept: "text/html" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("https://files.rashmiranjanparija.in/dashboard/files?source=legacy");

  const otherHost = await request.get("/", {
    headers: { Host: "file-storage-app-nine-x-vercel-x-app" },
    maxRedirects: 0,
  });
  expect(otherHost.status()).toBe(200);
});

test("keeps the preview glow inside the viewport at narrow widths and near the pointer edge", async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/#workspace");
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBeLessThanOrEqual(320);

  if (!isMobile) {
    await page.setViewportSize({ width: 1440, height: 850 });
    const preview = page.locator("#workspace");
    const bounds = (await preview.boundingBox())!;
    await preview.hover({ position: { x: Math.floor(bounds.width) - 3, y: 24 } });
    await expect(preview.locator(".preview-glint")).toHaveCSS("opacity", "1");
    expect(await width()).toBeLessThanOrEqual(1440);
  }
});
