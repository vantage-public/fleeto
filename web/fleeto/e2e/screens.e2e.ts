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
      if (write && !(frame.t === "invoke" && frame.action === "sign_in")) {
        throw new Error(`unexpected write from the page: ${String(message).slice(0, 200)}`);
      }
      server.send(message);
    });
  });
}

async function signIn(page: Page) {
  await guardWrites(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Admin" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("20 vehicles")).toBeVisible();
}

test("vehicle list filters on the server and opens a profile", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 820 });
  await signIn(page);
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
  await page.screenshot({ path: `${SHOTS}/gallery.png`, fullPage: true });
});

test("phone width shows the list as cards", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await expect(page.locator("table")).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/01-vehicle-list-phone.png` });
});
