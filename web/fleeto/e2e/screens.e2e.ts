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
  await expect(page.getByText("20 vehicles", { exact: true })).toBeVisible();
}

test("vehicle list filters on the server and opens a profile", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 820 });
  await signIn(page);
  await openVehicles(page);
  await page.getByLabel("Status").selectOption({ label: "In Shop" });
  await expect(page.getByText("2 vehicles", { exact: true })).toBeVisible();
  await page.getByLabel("Status").selectOption({ label: "Status: all" });
  await page.getByRole("searchbox", { name: "Search name, VIN or plate" }).fill("mv10");
  await expect(page.getByText("8 vehicles", { exact: true })).toBeVisible();
  await page.getByRole("grid").getByText("MV101TRNS").click();
  await expect(page.getByText("Lifecycle")).toBeVisible();
});

// Long lists load as they scroll: only the rows in view are rendered, the table says how many
// rows the whole set has, scrolling brings other rows from the server, and a header click
// changes the order the server sends and goes back to the top.
const rowIndex = (page: Page, which: "first" | "last") =>
  page.locator("[data-vlist] tbody tr")[which]().getAttribute("aria-rowindex").then(Number);

test("meter history loads further readings as it scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 820 });
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await page.goto("/meter-history");
  const label = page.getByTestId("pager-label");
  await expect(label).toHaveText(/^[\d,]{3,} readings$/);
  const total = Number((await label.textContent())!.replace(/\D/g, ""));
  await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", String(total + 1));
  expect(await page.locator("[data-vlist] tbody tr").count()).toBeLessThan(80);
  expect(await rowIndex(page, "first")).toBe(2);
  // the middle of the list, in the default order (newest first)
  await page.locator("main").evaluate((m) => m.scrollTo({ top: m.scrollHeight / 2 }));
  await expect.poll(() => rowIndex(page, "first"), { timeout: 10_000 }).toBeGreaterThan(total / 3);
  await expect(page.getByRole("status", { name: "Loading rows" })).toHaveCount(0, { timeout: 10_000 });
  // a sort goes back to the top
  await page.locator("main").evaluate((m) => m.scrollTo({ top: 0 }));
  await page.locator("main").evaluate((m) => m.scrollTo({ top: 400 }));
  await page.getByRole("button", { name: "Reading" }).click();
  await expect(page.getByRole("columnheader", { name: "Reading" })).toHaveAttribute("aria-sort", "ascending");
  await expect.poll(() => page.locator("main").evaluate((m) => m.scrollTop)).toBeLessThan(400);
  await expect.poll(() => rowIndex(page, "first"), { timeout: 10_000 }).toBe(2);
  // scroll half way: rows from the middle of the set arrive, and no row above them is rendered
  await page.locator("main").evaluate((m) => m.scrollTo({ top: m.scrollHeight / 2 }));
  await expect.poll(() => rowIndex(page, "first"), { timeout: 10_000 }).toBeGreaterThan(total / 3);
  await expect(page.getByRole("status", { name: "Loading rows" })).toHaveCount(0, { timeout: 10_000 });
  // End: the last reading
  await page.locator("[data-vlist]").focus();
  await page.keyboard.press("End");
  await expect.poll(() => rowIndex(page, "last"), { timeout: 10_000 }).toBe(total + 1);
  await expect(page.locator("[data-vlist] tr[data-selected]")).toHaveAttribute("aria-rowindex", String(total + 1));
  await expect(label).toHaveText(`${total.toLocaleString("en-GB")} readings`);
});

test("service tasks reach the last task by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 820 });
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Fleet overview" })).toBeVisible();
  await page.goto("/service-tasks");
  const label = page.getByTestId("pager-label");
  await expect(label).toHaveText(/^[\d,]{3,} service tasks$/);
  const total = Number((await label.textContent())!.replace(/\D/g, ""));
  await page.locator("[data-vlist]").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-vlist] tr[data-selected]")).toHaveAttribute("aria-rowindex", "3");
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.locator("[data-vlist] tr[data-selected]").getAttribute("aria-rowindex").then(Number)).toBeGreaterThan(10);
  await page.keyboard.press("End");
  await expect(page.locator("[data-vlist] tr[data-selected]")).toHaveAttribute("aria-rowindex", String(total + 1), { timeout: 10_000 });
  await expect(page.locator("[data-vlist] tr[data-selected]")).toBeInViewport();
  await page.keyboard.press("Home");
  await expect(page.locator("[data-vlist] tr[data-selected]")).toHaveAttribute("aria-rowindex", "2", { timeout: 10_000 });
  // `/` goes to the search, Esc comes back to the list
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox", { name: "Search service tasks" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-vlist]")).toBeFocused();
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
  await expect(page.getByText("20 vehicles", { exact: true })).toBeVisible();
  await expect(page.locator("table")).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/01-vehicle-list-phone.png` });
});
