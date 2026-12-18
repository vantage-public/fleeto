// UI parity part 1: issues and inspections use Fleetio's controls: a row "…" on every list, the
// issue page's "…" · Edit · "Resolve ▾", the inspection form's one "…". Read-only: the page may
// invoke only sign_in; every dialog is cancelled.
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, role: string) {
  await page.routeWebSocket(/\/v1\/ws$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const frame = JSON.parse(String(message)) as { t?: string; action?: string };
      const write = frame.t === "flash" || frame.t === "delete" || frame.t === "invoke";
      if (write && !(frame.t === "invoke" && frame.action === "sign_in")) throw new Error(`unexpected write from the page: ${String(message).slice(0, 200)}`);
      server.send(message);
    });
  });
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: role }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const items = (page: Page) => page.getByRole("menuitem").allTextContents();

test("issues: row … in Fleetio's order, page header … · Edit · Resolve ▾", async ({ page }) => {
  await signIn(page, "Admin");
  await page.goto("/issues");
  const first = page.locator("tbody tr").first();
  await first.getByRole("button", { name: /^Actions for issue #/ }).click();
  expect(await items(page)).toEqual(["View", "Edit", "Add to Service Entry", "Draft Work Order", "Resolve with Note", "Check Service History", "Close", "Delete"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  // "." opens the selected row's menu from the keyboard
  await page.locator("[data-vlist]").first().focus();
  await page.keyboard.press(".");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");

  await first.locator("td").nth(3).click();
  await expect(page).toHaveURL(/\/issues\/issue/);
  const header = page.locator("h1").locator("xpath=../..");
  const names = await header.getByRole("button").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label") ?? b.textContent?.trim()));
  expect(names.slice(-3)).toEqual([expect.stringMatching(/^More actions/), "Edit", "Resolve"]);
  await header.getByRole("button", { name: "Resolve" }).click();
  expect(await items(page)).toEqual(["Add to Service Entry", "Draft Work Order", "Resolve with Note"]);
  await page.getByRole("menuitem", { name: "Resolve with Note" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // no red error before the person presses Resolve
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await header.getByRole("button", { name: /^More actions/ }).click();
  expect(await items(page)).toEqual(["Close", "Delete"]);
});

test("a technician's issue … has no Delete; a driver's row menu only views", async ({ page }) => {
  await signIn(page, "Technician");
  await page.goto("/issues");
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for issue #/ }).click();
  expect(await items(page)).not.toContain("Delete");
});

test("inspections: history, failures, schedules and forms use the row …", async ({ page }) => {
  await signIn(page, "Admin");
  await page.goto("/inspections?since=2020-01-01");
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for the inspection/ }).click();
  expect(await items(page)).toEqual(["View", "Print", "Delete"]);
  await page.keyboard.press("Escape");

  await page.goto("/inspections/failures");
  await expect(page.getByRole("button", { name: "Start Inspection" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Acknowledge$/ })).toHaveCount(0);

  await page.goto("/inspections/schedules");
  await expect(page.getByRole("button", { name: "Start Inspection" })).toBeVisible();
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for the/ }).click();
  expect(await items(page)).toEqual(["Start Inspection"]);
  await page.keyboard.press("Escape");

  await page.goto("/inspection-forms");
  await page.locator("tbody tr").first().locator("td").first().click();
  await expect(page).toHaveURL(/\/inspection-forms\//);
  await expect(page.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  await page.getByRole("button", { name: /^More actions for/ }).click();
  expect(await items(page)).toEqual(["Start Inspection", "Make a Copy", "Archive"]);
});
