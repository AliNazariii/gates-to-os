import { test, expect } from "@playwright/test";

test("keep the Persian selection and undo history through a source map update", async ({
  page,
}) => {
  await page.goto("./#compiler");
  const editor = page.locator("#editor");
  await page.locator("#program").selectOption("hello");
  await expect(editor).toHaveValue(/سلام، دنیا/);
  const original = await editor.inputValue();
  await editor.focus();
  await editor.evaluate((el) => {
    const start = el.value.indexOf("سلام");
    el.setSelectionRange(start, start + 4, "backward");
  });
  await page.keyboard.insertText("نیم‌فاصله A۱۲");
  await page.locator("[data-act=build]").click();
  await editor.focus();
  const range = await editor.evaluate((el) => {
    const start = el.value.indexOf("نیم‌فاصله"),
      end = start + "نیم‌فاصله".length;
    el.setSelectionRange(start, end, "backward");
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    return [start, end];
  });
  await expect(page.locator("#mapFilter")).toBeChecked();
  expect(
    await editor.evaluate((el) => [
      el.selectionStart,
      el.selectionEnd,
      el.selectionDirection,
    ]),
  ).toEqual([...range, "backward"]);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor).toHaveValue(original);
  await expect(page.locator("#highlight")).toContainText("سلام، دنیا");
});

test("align the highlight with native mixed-script text on both scroll axes", async ({
  page,
}) => {
  await page.goto("./#compiler");
  const editor = page.locator("#editor"),
    area = page.locator(".editor-wrap");
  const line = '  بنویس("نیم‌فاصله A۱۲"); // عدد ۴۲ ';
  await editor.fill(
    Array.from({ length: 35 }, () => line.repeat(5)).join("\n"),
  );
  await editor.evaluate((el) => {
    el.scrollTop = 73;
    el.scrollLeft = 85;
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.querySelector("#editor"),
          pre = document.querySelector("#highlight");
        return (
          el.scrollLeft > 0 &&
          el.scrollTop > 0 &&
          pre.scrollLeft === el.scrollLeft &&
          pre.scrollTop === el.scrollTop
        );
      }),
    )
    .toBe(true);
  // Paint the highlight and the browser's native text separately with identical ink.
  await page.addStyleTag({
    content:
      ".editor-wrap, #highlight, #editor {background: #000} #editor {background: transparent; caret-color: transparent} #highlight, #highlight * {color: white !important} #editor, #highlight {scrollbar-width:none}",
  });
  await page.evaluate(() => document.fonts.ready);
  const overlay = await area.screenshot();
  await page.addStyleTag({
    content:
      "#highlight {visibility:hidden} #editor {color: white; -webkit-text-fill-color:white}",
  });
  const native = await area.screenshot();
  const agreement = await page.evaluate(
    async (images) => {
      async function ink(src) {
        const img = new Image();
        img.src = "data:image/png;base64," + src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(3, 3, img.width - 6, img.height - 6).data;
      }
      const [a, b] = await Promise.all(images.map(ink));
      let common = 0,
        total = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] > 64 || b[i] > 64) total++;
        if (a[i] > 64 && b[i] > 64) common++;
      }
      return common / total;
    },
    [overlay.toString("base64"), native.toString("base64")],
  );
  expect(agreement).toBeGreaterThan(0.9);
});

test("operate the circuit drawing with a pointer and a keyboard in a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#circuit");
  const picker = page.locator("#circuitName");
  await picker.selectOption("FULL");
  const wire = page.locator(".circuit-scroll path[data-source=a]").first();
  await expect(wire).toHaveAttribute("data-value", "0");
  await page.locator("[data-pin=a]").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-pin=a]")).toBeFocused();
  await expect(wire).toHaveAttribute("data-value", "1");
  await page.locator("svg g[data-child=ab] rect").click();
  await expect(picker).toHaveValue("HALF");
  const gate = page.locator("svg g[data-child=sum]");
  await gate.focus();
  await page.keyboard.press("Space");
  await expect(picker).toHaveValue("XOR");
  await expect(page.locator("[data-act=parent]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker).toHaveValue("HALF");
  await expect(gate).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
