import { expect, test } from "@playwright/test";

test("new user can understand the product and reach the evidence flow", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("The House");
  await expect(page.getByRole("heading", { name: /Find the wallets that keep winning/i })).toBeVisible();
  await expect(page.locator(".data-badge")).toContainText(/snapshot|Fixture demo/i);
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
  await expect(page.getByRole("link", { name: "Methodology", exact: true })).toHaveAttribute("href", "/methodology");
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
