import { test, expect } from "@playwright/test";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function enter(page) {
  await page.goto("/");
  await button(page, "Open workspace").click();
  await expect(page.getByRole("heading", { name: "Incidents" })).toBeVisible();
  await expect(page.locator(".incident").first()).toBeVisible();
}
async function capture(page, file) {
  if (process.env.CAPTURE === "1") {
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(1, 1);
    await page.screenshot({ path: "docs/" + file + ".png" });
  }
}
test("filter by severity, clear a search, navigate pages and sign out", async ({
  page,
}) => {
  await page.goto("/");
  await expect(button(page, "Open workspace")).toBeVisible();
  await capture(page, "entry");
  await enter(page);
  await capture(page, "desk");
  await page.locator(".incident").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await capture(page, "timeline");
  await page.keyboard.press("Escape");
  await page.getByLabel("Filter severity").selectOption("Critical");
  await expect(page.locator(".incident")).toHaveCount(1);
  await page.getByLabel("Search incidents").fill("unknown-xyz");
  await button(page, "View all incidents").click();
  await button(page, "Next page").click();
  await expect(page.locator(".incident")).toHaveCount(4);
  await button(page, "Sign out").click();
  await page.reload();
  await expect(button(page, "Open workspace")).toBeVisible();
});
test("mobile service navigation and activity", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await capture(page, "mobile");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button(page, "Open menu").click();
  await button(page, "Services").click();
  await page.locator(".service").filter({ hasText: "Payments" }).click();
  await expect(page.locator(".incident")).toHaveCount(2);
  await button(page, "Open menu").click();
  await button(page, "Activity").click();
  await page.locator(".event").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
test("declaration, reassignment, note, resolution and refresh", async ({
  page,
}) => {
  await enter(page);
  await button(page, "Declare incident").click();
  await page.getByLabel("Incident title").fill("Unexpected order retries");
  await page
    .getByLabel("Impact")
    .fill("Duplicate retries detected on the checkout screen.");
  await button(page, "Create incident").click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Unexpected order retries")).toBeVisible();
  await button(page, "Reassign").click();
  await page.getByLabel("New responder").selectOption("Maya Chen");
  await button(page, "Save assignment").click();
  await expect(drawer.getByText("Assigned to Maya Chen")).toBeVisible();
  await page
    .getByLabel("Update", { exact: true })
    .fill("Investigating delivery.");
  await button(page, "Post note").click();
  await expect(drawer.getByText("Investigating delivery.")).toBeVisible();
  await button(page, "Change status").click();
  await page.getByLabel("New status").selectOption("Resolved");
  await page.getByLabel("Update", { exact: true }).fill("Retry logic fixed.");
  await button(page, "Update status").click();
  await expect(drawer.getByText("Retry logic fixed.")).toBeVisible();
  await capture(page, "resolved");
  await page.reload();
  await expect(page.locator(".incident").first()).toContainText("Resolved");
  await expect(page.locator(".incident").first()).toContainText("Maya Chen");
});

test("download a plain text shift handover", async ({ page }) => {
  await enter(page);
  await page.getByLabel("Search incidents").fill("INC-1042");
  await page.locator(".incident").first().click();
  const pending = page.waitForEvent("download");
  await button(page, "Download handover").click();
  const file = await pending;
  expect(file.suggestedFilename()).toEqual("INC-1042-handover.txt");
  const { readFile } = await import("node:fs/promises");
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("Checkout requests timing out");
  expect(text).toContain("Declared the incident");
});

test("a stale browser preserves its draft, shows the conflict and can retry", async ({
  page,
  context,
}) => {
  await enter(page);
  const other = await context.newPage();
  await other.goto("/");
  for (const tab of [page, other]) {
    await tab.getByLabel("Search incidents").fill("INC-1042");
    await tab.locator(".incident").first().click();
  }
  await page
    .getByLabel("Update", { exact: true })
    .fill("First responder update");
  await button(page, "Post note").click();
  await expect(page.getByText("First responder update")).toBeVisible();
  const draft = other.getByLabel("Update", { exact: true });
  await draft.fill("Another update");
  await button(other, "Post note").click();
  await expect(other.getByRole("alert")).toContainText("changed");
  await expect(draft).toHaveValue("Another update");
  await expect(other.getByText("First responder update")).toBeVisible();
  await button(other, "Post note").click();
  await expect(other.locator(".timeline")).toContainText("Another update");
  await other.close();
});
