// Chunks 12/13: the role-aware home, the reports and the cut-over check, read-only. The only
// actions the page may invoke are reads: sign_in, run_report and check_cutover.
import { expect, test, type Page } from "@playwright/test";

async function guardWrites(page: Page) {
  await page.routeWebSocket(/\/v1\/ws$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const frame = JSON.parse(String(message)) as { t?: string; action?: string };
      const write = frame.t === "flash" || frame.t === "delete" || frame.t === "invoke";
      const read = frame.t === "invoke" && ["sign_in", "run_report", "check_cutover"].includes(frame.action ?? "");
      if (write && !read) throw new Error(`unexpected write from the page: ${String(message).slice(0, 200)}`);
      server.send(message);
    });
  });
}

async function signIn(page: Page, role: string) {
  await guardWrites(page);
  await page.goto("/");
  await page.getByRole("button", { name: role }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("admin home: counts open their lists, status breakdown, cost bars", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  await signIn(page, "Admin");
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Vehicles per status" })).toContainText("Active");
  await expect(page.getByRole("img", { name: /Cost per month/ })).toBeVisible();
  const open = page.getByRole("link", { name: /^Open: \d+$/ });
  await expect(open).toBeVisible();
  const n = Number((await open.getAttribute("aria-label"))!.split(": ")[1]);
  await open.click();
  await expect(page).toHaveURL(/\/issues\?tab=open/);
  expect(n).toBeGreaterThanOrEqual(0);
});

test("a report runs, sorts and exports CSV", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  await signIn(page, "Admin");
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await page.goto("/reports/operating-costs?period=custom&from=2026-11-01&to=2026-11-30");
  await expect(page.getByRole("cell", { name: "Total", exact: true })).toBeVisible();
  await expect(page.getByText("€32,181.01").first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe("fleeto-operating-costs-2026-11-01_2026-11-30.csv");
});

test("the cut-over check judges every area in words", async ({ page }) => {
  await signIn(page, "Admin");
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await page.goto("/cutover");
  await expect(page.getByRole("status").filter({ hasText: /Ready to switch off Fleetio|Not ready/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Vehicles" })).toBeVisible();
});

test("a technician gets My work and no reports", async ({ page }) => {
  await signIn(page, "Technician");
  await expect(page.getByRole("heading", { name: "My work" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0);
  await page.goto("/reports/fuel");
  await expect(page.getByRole("alert")).toContainText("can't open reports");
});

test("a driver's home has the phone buttons", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "Driver");
  await expect(page.getByRole("link", { name: "Add fuel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My vehicles" })).toBeVisible();
});
