// Read-only walk over the screens as the demo admin. The only write the tests let through is
// the sign-in itself (a session row); any other write fails the run.
import { expect, test, type Page } from "@playwright/test";

const SHOTS = "/tmp/fleeto-shots";

async function guardWrites(page: Page) {
  await page.routeWebSocket(/\/v1\/ws$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const frame = JSON.parse(String(message)) as { t?: string; action?: string };
      const write = frame.t === "flash" || frame.t === "delete" || frame.t === "invoke";
      // reads that are actions: sign-in, the reports and the cut-over check (chunks 12/13)
      const read = frame.t === "invoke" && ["sign_in", "run_report", "check_cutover", "vehicle_cost_summary"].includes(frame.action ?? "");
      if (write && !read) {
        throw new Error(`unexpected write from the page: ${String(message).slice(0, 200)}`);
      }
      server.send(message);
    });
  });
}

async function signIn(page: Page, role = "Admin") {
  await guardWrites(page);
  await page.goto("/");
  await page.getByRole("button", { name: role }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function openVehicles(page: Page) {
  await page.getByRole("link", { name: "Vehicle List" }).first().click();
  await expect(page.getByText("20 vehicles")).toBeVisible();
}

test("vehicle list filters on the server and opens a profile", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 820 });
  await signIn(page);
  await openVehicles(page);
  await page.getByLabel("Status").selectOption({ label: "In Shop" });
  await expect(page.getByText("2 vehicles")).toBeVisible();
  await page.getByLabel("Status").selectOption({ label: "Status: all" });
  await page.getByRole("searchbox", { name: "Search name, VIN or plate" }).fill("mv10");
  await expect(page.getByText("8 vehicles")).toBeVisible();
  await page.getByRole("table").getByText("MV101TRNS").click();
  await expect(page.getByText("Lifecycle")).toBeVisible();
});

test("the component gallery shows every state with sample data", async ({ page }) => {
  await guardWrites(page);
  await page.goto("/gallery");
  await expect(page.getByRole("heading", { name: "Fleeto components" })).toBeVisible();
  await expect(page.getByText("No vehicles match these filters.")).toBeVisible();
  await expect(page.getByText("Only an admin can import from Fleetio")).toBeVisible();
  // chunks 12/13 sections render too; the page is now too tall for one full-page capture
  await expect(page.getByText("Subtotal Florida").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/gallery.png` });
});

test("phone width shows the list as cards", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await page.goto("/vehicles");
  await expect(page.getByText("20 vehicles")).toBeVisible();
  await expect(page.locator("table")).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/01-vehicle-list-phone.png` });
});
