import { test, expect } from "@playwright/test";
test("Trace the live guest from reset and resume its Persian shell", async ({
  page,
}) => {
  await page.goto("./#computer");
  await page.locator("[data-act=debugBoot]").click();
  await expect(
    page.getByRole("heading", { name: "معماری رایانه", exact: true }),
  ).toBeVisible();
  await page.locator("[data-act=edge]").click();
  await expect(page.locator(".edge-log tbody")).toContainText("واکشی");
  await page.locator("[data-act=edge]").click();
  await expect(page.locator(".edge-log tbody")).toContainText("CALL");
  await page.locator("[data-nav=computer]").click();
  await expect(page.locator("#terminalOutput")).toContainText(
    "شِل رله‌ـ۱۶ آماده است",
  );
  await page.locator("#shellInput").fill("پژواک 🌱");
  await page.locator("#shellInput").press("Enter");
  await expect(page.locator("#terminalOutput")).toContainText("🌱\n🌱");
  await page.locator("[data-act=traceGuest]").click();
  await expect(page.locator(".edge-log tbody")).toContainText("0xFF02");
});
test("Export generated code, reassemble it and pause before address zero", async ({
  page,
}) => {
  await page.goto("./#compiler");
  await page
    .locator("#editor")
    .fill('تابع اصلی() { بنویس("سلام"); برگردان ۰; }');
  await page.locator("[data-act=build]").click();
  await page.locator("#exportKind").selectOption("assembly");
  const file = page.waitForEvent("download");
  await page.locator("[data-act=download]").click();
  expect((await file).suggestedFilename()).toMatch(/\.asm$/);
  await page.locator("[data-act=toAssembly]").click();
  await expect(page.locator("#editor")).toHaveValue(/CALL fn_main/);
  await page.locator('[data-break="0"]').click();
  await page.locator("[data-act=run]").click();
  await expect(page.locator(".notice")).toContainText("0x0000");
  await expect(page.locator(".state .subtle")).toContainText("۰");
  await page.locator("[data-act=run]").click();
  await expect(page.locator(".status")).toHaveText("پایان اجرا");
  await page.locator("[data-state=Terminal]").click();
  await expect(page.locator("#terminalOutput")).toHaveText("سلام");
});
test("Wire implication with two NAND gates and verify all input vectors", async ({
  page,
}) => {
  await page.goto("./#circuit");
  await page.locator("#circuitName").selectOption("PATCH");
  await page.locator("[data-act=checkPatch]").click();
  await expect(page.getByRole("status")).toContainText("نامنطبق");
  await page.locator("[data-patch=a]").selectOption("b");
  await page.locator("[data-patch=c]").selectOption("a");
  await page.locator("[data-act=checkPatch]").click();
  await expect(page.getByRole("status")).toContainText("درست است");
});
test("A source-mapped address changed by the guest displays the fetched machine word", async ({
  page,
}) => {
  await page.goto("./#assembly");
  await page
    .locator("#editor")
    .fill("LDI R0, 1024\nLDI R1, target\nST R0, [R1]\nJMP target\ntarget: NOP");
  await page.locator("[data-act=build]").click();
  await page.locator("[data-act=run]").click();
  await expect(page.locator(".status")).toHaveText("پایان اجرا");
  await page.locator("[data-nav=trace]").click();
  await expect(page.locator(".source-strip")).toContainText("HALT");
  await expect(page.locator(".source-strip")).toContainText("0x0400");
  await expect(page.locator(".source-strip")).toContainText("حافظهٔ زنده");
});
