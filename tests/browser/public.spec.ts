import { expect, test } from "@playwright/test";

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

test("opens the preview and lets visitors search and switch sample views", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the preview" }).click();
  await expect(page).toHaveURL(/#workspace$/);

  const library = page.getByRole("navigation", { name: "Preview library" });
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

test("defaults to the system appearance and remembers a homepage theme override", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const appearance = page.getByRole("button", { name: "Appearance" });
  await appearance.click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");

  await appearance.click();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
});
