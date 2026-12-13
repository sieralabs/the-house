import { expect, test } from "@playwright/test";

test("new user can understand the product and reach the evidence flow", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("The House");
  await expect(page.getByRole("heading", { name: /Find the wallets that keep winning/i })).toBeVisible();
  await expect(page.locator(".data-badge")).toHaveAttribute("href", "/dashboard");
  await expect(page.locator(".data-badge")).toContainText(/API Dashboard/i);
  await expect(page.getByText("Solana wallet intelligence", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".hero-proof-card")).toBeVisible();
  await expect(page.locator(".hero-proof-disclosure")).toContainText(/counterparty loss pairing/i);
  const proofBox = await page.locator(".hero-proof-card").boundingBox();
  expect(proofBox).not.toBeNull();
  expect((proofBox?.y ?? 9999) + (proofBox?.height ?? 0)).toBeLessThanOrEqual(760);
  // Ensure animated hero phrase transitions do not cause any layout shift below h1
  await page.waitForTimeout(2800);
  const proofBoxAfter = await page.locator(".hero-proof-card").boundingBox();
  expect(proofBoxAfter?.y).toBe(proofBox?.y);
  expect(proofBoxAfter?.height).toBe(proofBox?.height);
  await expect(page.getByRole("link", { name: "Weekly report" })).toHaveAttribute("href", "/weekly");
  await page.getByRole("button", { name: "Docs" }).click();
  await expect(
    page.locator("#docs-mega-panel").getByRole("link", { name: /Methodology & Limits/i }),
  ).toHaveAttribute("href", "/methodology");
  await page.getByRole("link", { name: /Check my wallet/i }).first().click();
  await expect(page.locator("#wallet-check")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check wallet" })).toBeVisible();
});

test("methodology exposes definitions, coverage policy, and pricing", async ({ page }) => {
  await page.goto("/methodology");
  await expect(page.getByRole("heading", { name: "Transparent by construction." })).toBeVisible();
  await expect(page.getByText("Sensitivity: N = 2 / 3 / 5")).toBeVisible();
  await expect(page.getByText("Coverage and freshness")).toBeVisible();
  await expect(page.getByText("Pro watchlist")).toBeVisible();
  await expect(page.getByText("$49 / month")).toBeVisible();
});

test("wallet checker gives a clear invalid-address state without signing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Check my wallet/i }).first().click();
  await page.waitForLoadState("networkidle");
  await page.locator("#wallet-address").pressSequentially("abc");
  await expect(page.locator("#wallet-address")).toHaveValue("abc");
  await page.locator("button").filter({ hasText: "Check wallet" }).click();
  await expect(page.locator("#wallet-error")).toContainText(/canonical Solana address/i);
  await expect(page.getByText(/No transaction is signed/i)).toBeVisible();
});

test("navigating from scrolled homepage to token, wallet, and sdk-mcp resets scroll to top cleanly", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, 1800));
  const firstToken = page.locator("a.token-card").first();
  await firstToken.scrollIntoViewIfNeeded();
  await firstToken.click();
  await page.waitForURL(/\/token\//);
  await expect(page.locator(".detail-page h1")).toBeVisible();
  await expect(page.locator(".primary-nav a.active")).toHaveAttribute("href", "/#tokens");
  const tokenScrollY = await page.evaluate(() => window.scrollY);
  expect(tokenScrollY).toBeLessThanOrEqual(4);

  await page.goto("/");
  const firstWallet = page.locator("a.ws-wallet-card").first();
  await firstWallet.scrollIntoViewIfNeeded();
  await firstWallet.click();
  await page.waitForURL(/\/wallet\//);
  await expect(page.locator(".verdict-card h1")).toBeVisible();
  await expect(page.locator(".primary-nav a.active")).toHaveCount(0);
  const walletScrollY = await page.evaluate(() => window.scrollY);
  expect(walletScrollY).toBeLessThanOrEqual(4);

  await page.goto("/sdk-mcp");
  await expect(page.locator(".gb-actions a[href='/api/docs']")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Build on the same snapshot/i })).toBeVisible();
});
