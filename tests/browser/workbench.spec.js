import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const navigate = async (page, id) => page.locator(`[data-nav="${id}"]`).click();
async function capture(page, file) {
  if (process.env.CAPTURE && test.info().project.name === "chromium") {
    await mkdir("docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "docs/screenshots/" + file + ".png",
      fullPage: true,
    });
  }
}
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(new URL(page.url()).origin))
      errors.push(r.status() + " " + r.url());
  });
  page.testErrors = errors;
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "ردیاب اجرا", exact: true }),
  ).toBeVisible();
});
test.afterEach(async ({ page }) => expect(page.testErrors).toEqual([]));
test("Follow a compiled addition through its active wires and gates", async ({
  page,
}) => {
  await expect(page.locator(".source-strip")).toContainText(
    "بگذار بعدی = الف + ب;",
  );
  await expect(page.locator(".source-strip")).toContainText("ADD R1, R0");
  await expect(page.locator('[data-wire="alu-a"]')).toHaveAttribute(
    "data-active",
    "true",
  );
  await capture(page, "trace");
  await page.locator("[data-part=ALU]").click();
  await expect(page.getByRole("dialog")).toContainText("0x000D");
  await page.locator("[data-act=inspectLogic]").click();
  await expect(page.locator("#circuitName")).toHaveValue("ADD16");
  await page.locator('.child[data-child="lane0"]').click();
  await expect(page.locator("#circuitName")).toHaveValue("FULL");
  await page.locator('.child[data-child="ab"]').click();
  await expect(page.locator("#circuitName")).toHaveValue("HALF");
  await page.locator('.child[data-child="sum"]').click();
  await expect(page.locator("#circuitName")).toHaveValue("XOR");
  await page.locator('.child[data-child="both"]').click();
  await expect(page.locator("#circuitName")).toHaveValue("NAND");
});
test("NAND truth table, full adder, wiring validation, rising clock", async ({
  page,
}) => {
  await navigate(page, "circuit");
  await expect(page.locator(".two-col tbody tr")).toHaveCount(4);
  await expect(page.locator(".two-col tbody tr").last()).toHaveText("110");
  await page.locator("[data-pin=b]").click();
  await expect(page.locator(".pin strong")).toHaveText("0");
  await page.locator("#circuitName").selectOption("FULL");
  for (const pin of ["a", "b", "cin"])
    await page.locator("[data-pin=" + pin + "]").click();
  await expect(page.locator(".pin strong")).toHaveText(["1", "1"]);
  await expect(page.locator(".child")).toHaveCount(3);
  await capture(page, "full-adder");
  await page.locator("#circuitName").selectOption("PATCH");
  await page.locator("[data-patch=a]").selectOption("right.out");
  await expect(page.getByRole("alert")).toContainText(/حلقه|چرخه/);
  await page.locator("#circuitName").selectOption("RAM");
  await page.locator("#seqData").fill("9");
  await page.locator("#seqData").press("Tab");
  await page.locator("[data-act=clock]").click();
  await expect(page.locator(".seq-grid .reg").first()).toContainText("1001");
});
test("Assemble, break on store, watch memory, resume and reset", async ({
  page,
}) => {
  await navigate(page, "assembly");
  await page
    .locator("#editor")
    .fill(
      "LDI R0, 65\nLDI R1, 0x0200\nST R0, [R1]\nLDI R1, 0xff00\nST R0, [R1]\nHALT",
    );
  await page.getByRole("button", { name: "اسمبل و بارگذاری" }).click();
  await page.getByRole("button", { name: "نقطهٔ توقف 0x0004" }).click();
  await page.getByRole("button", { name: "اجرا", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("نقطهٔ توقف در 0x0004");
  await page.getByRole("button", { name: "حافظه", exact: true }).click();
  await page.locator("#watch").fill("0x0200");
  await page.locator("#watch").press("Tab");
  await page.getByRole("button", { name: "اجرا", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "دسترسی به نشانی زیر نظر 0x0200",
  );
  await page.locator("#memAddr").fill("0x0200");
  await page.getByRole("button", { name: "برو", exact: true }).click();
  await expect(page.locator(".state tbody tr").first()).toContainText("0x0041");
  await expect(page.locator(".state tbody tr").first()).toHaveClass("current");
  await page.getByRole("button", { name: "اجرا", exact: true }).click();
  await expect(page.locator(".status")).toHaveText("پایان اجرا");
  await page.locator("[data-state=Terminal]").click();
  await expect(page.locator("#terminalOutput")).toHaveText("A");
  await page.getByRole("button", { name: "بازنشانی", exact: true }).click();
  await page.getByRole("button", { name: "یک لبه", exact: true }).click();
  await page.getByRole("button", { name: "یک دستور", exact: true }).click();
  await navigate(page, "cpu");
  await expect(page.locator(".inspect-status")).toContainText("ثبت نتیجه");
});
test("Compile new source, filter a statement, inspect artifacts and output", async ({
  page,
}) => {
  await navigate(page, "compiler");
  await page
    .locator("#editor")
    .fill(
      "تابع اصلی() {\n  بگذار مقدار = ۶ * ۷;\n  چاپ(مقدار);\n  برگردان مقدار;\n}",
    );
  await page.getByRole("button", { name: "کامپایل و بارگذاری" }).click();
  await page.locator("#mapLine").fill("2");
  await page.locator("#mapLine").press("Tab");
  await expect(page.locator(".listing")).toContainText("CALL rt_mul");
  await expect(page.locator(".listing")).not.toContainText("HALT");
  await page.locator("[data-pipeline=Machine]").click();
  await expect(page.locator(".listing tbody")).toContainText(/[01]{16}/);
  await page.locator("[data-pipeline=AST]").click();
  await expect(page.locator(".code-object")).toContainText('"kind": "binary"');
  await page.locator("[data-pipeline=Tokens]").click();
  await expect(page.locator(".code-object")).toContainText('"text": "fn"');
  await page.locator("[data-pipeline=Symbols]").click();
  await expect(page.locator(".code-object")).toContainText("مقدار");
  await page.locator("[data-pipeline=Assembly]").click();
  await capture(page, "compiler");
  await page.getByRole("button", { name: "اجرا", exact: true }).click();
  await expect(page.locator(".status")).toHaveText("پایان اجرا");
  await page.locator("[data-state=Terminal]").click();
  await expect(page.locator("#terminalOutput")).toHaveText("۴۲");
  await page.locator("#editor").fill("fn main() { print(missing); }");
  await page.getByRole("button", { name: "کامپایل و بارگذاری" }).click();
  await expect(page.getByRole("status")).toContainText("متغیر تعریف نشده");
});
test("Boot the guest, type commands, run linked applications and render pixels", async ({
  page,
}) => {
  await navigate(page, "computer");
  await page.getByRole("button", { name: "راه‌اندازی رایانه" }).click();
  await expect(page.locator("#terminalOutput")).toContainText(
    "شِل رله‌ـ۱۶ آماده است.",
  );
  const enter = async (msg) => {
    await page.locator("#shellInput").fill(msg);
    await page.locator("#shellInput").press("Enter");
  };
  await enter("راهنما");
  await expect(page.locator("#terminalOutput")).toContainText(
    "راهنما  پژواک  پاک",
  );
  await enter("اجرا فیبوناچی");
  await expect(page.locator("#terminalOutput")).toContainText(
    "۰ ۱ ۱ ۲ ۳ ۵ ۸ ۱۳",
  );
  await enter("اجرا نمایشگر");
  await expect(page.locator(".screen .lit")).toHaveCount(32);
  await enter("اجرا حساب");
  await expect(page.locator("#terminalOutput")).toContainText("یک محاسبه");
  await enter("۷×۸");
  await expect(page.locator("#terminalOutput")).toContainText("۵۶");
  await capture(page, "monitor");
  await enter("اجرا زندگی");
  await expect(page.locator("#terminalOutput")).toContainText("نسل ۰");
  await enter("");
  await expect(page.locator("#terminalOutput")).toContainText("نسل ۱");
  await expect(page.locator(".screen .lit")).toHaveCount(5);
  await enter("خ");
  await enter("پژواک بازگشت");
  await expect(page.locator("#terminalOutput")).toContainText("بازگشت\nبازگشت");
});
test("Complete a validated lesson and retain progress after reload", async ({
  page,
}) => {
  await navigate(page, "learn");
  await page.locator('[data-chapter="2"]').click();
  await page.locator("[data-lesson-pin=a]").fill("1");
  await page.locator("[data-lesson-pin=b]").fill("1");
  await page.getByRole("button", { name: "بررسی پاسخ" }).click();
  await expect(page.locator(".lesson-result")).toContainText("درست است");
  await page.reload();
  await expect(page.locator('[data-chapter="2"]')).toContainText("✓");
  await page.locator('[data-chapter="2"]').click();
  await page.getByRole("button", { name: "باز کردن در میز کار" }).click();
  await expect(page.locator("#circuitName")).toHaveValue("NAND");
});
test("Mobile navigation and keyboard inspection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "فهرست" }).click();
  await navigate(page, "cpu");
  const alu = page.locator("[data-part=ALU]");
  await alu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
