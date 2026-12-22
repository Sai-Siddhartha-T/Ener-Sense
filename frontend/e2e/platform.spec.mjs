import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const creds = process.env.TEST_USER
  ? { name: process.env.TEST_USER, password: process.env.TEST_PASSWORD }
  : JSON.parse(readFileSync("../backend/.runtime/access.json", "utf8"));
const paths = {
  "": "Generation & demand",
  analytics: "Power stations",
  forecasting: "Forecast workspace",
  anomalies: "Z-score",
  maintenance: "Station directory",
  household: "Monthly consumption",
  sustainability: "Environmental indicators",
  simulator: "What-if model",
  reports: "Forecast comparison",
  map: "Consumption across India",
  quality: "indian_city_energy_may.csv",
  assistant: "Ask about your records",
};
for (const [width, height] of [
  [1440, 1020],
  [768, 1024],
  [390, 844],
]) {
  test("workspace " + width, async ({ page }, testInfo) => {
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 320));
    });
    page.on("pageerror", (e) => {
      console.log(page.url(), e.stack?.slice(0, 500));
      errors.push(e.message);
    });
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByLabel("Username").fill(creds.name);
    await page.getByLabel("Password").fill(creds.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Smart city twin")).toBeVisible();
    await expect(
      page.getByText("Active anomalies").locator("..").locator("strong"),
    ).toHaveText(/^\d+$/);
    await page.waitForTimeout(900);
    await page.screenshot({ path: testInfo.outputPath("workspace.png") });
    if (width === 1440) {
      await expect(page.locator("canvas")).toBeVisible();
      await page.getByLabel("Twin city").selectOption("Delhi");
      await page.getByRole("button", { name: "DE_S1" }).click();
      await expect(page.locator(".twin canvas")).toBeVisible();
      await expect(page.locator(".twin > .row b")).toHaveText("DE_S1");
      await page.getByTitle("Switch dimensions").click();
      await expect(page.locator(".flat")).toBeVisible();
      await page.locator(".heading select").first().selectOption("Delhi");
      await expect(page.getByText("of 2", { exact: true })).toBeVisible();
      await page.getByTitle("Clear filters").click();
    }
    for (const [id, title] of Object.entries(paths)) {
      if (id) {
        if (width <= 950) await page.getByLabel("Toggle menu").click();
        await page.locator('nav a[href="/' + id + '"]').click();
      }
      await expect(
        page.getByText(title, { exact: id !== "anomalies" }).first(),
      ).toBeVisible();
      await expect(page.locator("[role=alert]")).toHaveCount(0);
      await page.waitForTimeout(240);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect.soft(overflow, id + " overflow").toBeLessThanOrEqual(1);
      if (width !== 1440) continue;
      if (id === "analytics")
        await expect(page.locator(".js-plotly-plot")).toBeVisible();
      if (id === "forecasting") {
        await page.getByText("Generate forecast").click();
        await expect(page.getByText(/Lowest validation MAE/)).toBeVisible();
        await expect(page.locator(".recharts-surface").first()).toBeVisible();
      }
      if (id === "anomalies") {
        const dropdown = page
          .getByRole("combobox", { name: /Investigation/ })
          .first();
        const original = await dropdown.inputValue();
        await dropdown.selectOption("Acknowledged");
        await expect(dropdown).toHaveValue("Acknowledged");
        await dropdown.selectOption(original);
        await expect(dropdown).toHaveValue(original);
      }
      if (id === "maintenance") {
        const scheduled = page.locator(".calendar button:enabled").first();
        await scheduled.click();
        await expect(scheduled).toHaveAttribute("aria-pressed", "true");
        await page.getByText("Show all dates").click();
        const note = "Playwright " + Date.now();
        await page.getByText("Add work order").click();
        await page.getByLabel("Due date").fill("2030-04-03");
        await page.getByLabel("Work description").fill(note);
        await page.getByText("Save work order").click();
        const row = page.locator("tr").filter({ hasText: note });
        await row.getByText("Edit").click();
        await page.getByLabel("Work description").fill(note + " revised");
        await page.getByText("Save work order").click();
        await expect(row).toContainText("revised");
        page.once("dialog", (d) => d.accept());
        await row.getByText("Delete").click();
        await expect(row).toHaveCount(0);
      }
      if (id === "map") {
        await page.getByLabel("Inspect city").selectOption("Pune");
        await expect(page.getByRole("heading", { name: "Pune" })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath("map.png") });
      }
      if (id === "household") {
        await page.getByLabel("Household profile").selectOption("U0002");
        await expect(page.getByLabel("Household profile")).toHaveValue("U0002");
      }
      if (id === "simulator") {
        await page.getByLabel("Assumed INR").fill("100");
        await page.getByLabel("Assumed kg").fill("25");
        await page.getByText("Run scenario").click();
        await expect(page.getByText("Estimated impact")).toBeVisible();
        await expect(page.getByText("Planning recommendation")).toBeVisible();
      }
      if (id === "reports") {
        const wait = page.waitForEvent("download");
        await page.getByText("PDF").first().click();
        expect((await wait).suggestedFilename()).toMatch(/pdf$/);
      }
      if (id === "assistant") {
        await page.getByText("Which city consumed the most?").click();
        await page.getByText("Ask assistant").click();
        await expect(page.getByText(/highest to lowest/)).toBeVisible({
          timeout: 30000,
        });
      }
    }
    await page.locator(".profile").click();
    await page.getByText("Sign out").click();
    await expect(page.getByLabel("Username")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
