import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const creds = process.env.TEST_USER
  ? { name: process.env.TEST_USER, password: process.env.TEST_PASSWORD }
  : JSON.parse(readFileSync("../backend/.runtime/access.json", "utf8"));

test.use({
  reducedMotion: "reduce",
  launchOptions: { args: ["--disable-webgl"] },
});
test("keyboard search and automatic 2D fallback", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Username").fill(creds.name);
  await page.getByLabel("Password").fill(creds.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".flat")).toBeVisible();
  await page.locator(".flat button").first().click();
  await expect(page.locator(".twin > .row b")).toHaveText("AH_S1");
  await page.getByTitle("Notifications").click();
  await expect(
    page.getByText(/unresolved flags in this selection/),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Find a page, city or station").fill("DE_S1");
  await page.getByRole("button", { name: /Delhi.*DE_S1/ }).click();
  await expect(page.getByText("Power stations")).toBeVisible();
  await expect(page.locator(".heading select").last()).toHaveValue("DE_S1");
  await page.locator(".profile").click();
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Username")).toBeVisible();
});
