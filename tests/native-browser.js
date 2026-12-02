import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { Builder, By, Key, until } from "selenium-webdriver";
import { Select } from "selenium-webdriver/lib/select.js";

const browser = process.env.BROWSER ?? "safari";
const base = process.env.LIVE_URL ?? "http://127.0.0.1:4173/";
const screenshotDir = process.env.SCREENSHOT_DIR;
let driver;
const find = (selector) =>
  driver.wait(until.elementLocated(By.css(selector)), 10000);
const click = async (selector) => (await find(selector)).click();
const textOf = async (selector) => (await find(selector)).getText();
async function waitForPaint() {
  await driver.executeAsyncScript(`
    const done = arguments[arguments.length - 1];
    document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  `);
}
async function capture(name) {
  if (!screenshotDir) return;
  await waitForPaint();
  await mkdir(screenshotDir, { recursive: true });
  await writeFile(
    `${screenshotDir}/${browser}-${name}.png`,
    await driver.takeScreenshot(),
    "base64",
  );
}

before(async () => {
  const builder = new Builder().forBrowser(browser);
  if (process.env.WEBDRIVER_URL) builder.usingServer(process.env.WEBDRIVER_URL);
  driver = await builder.build();
  const caps = await driver.getCapabilities();
  console.log(
    caps.get("browserName"),
    caps.get("browserVersion"),
    caps.get("platformName"),
  );
  await driver.manage().window().setRect({ width: 1280, height: 900 });
});
after(async () => {
  if (driver) await driver.quit();
});

test("edit mixed Persian source, compile and run it", async () => {
  await driver.get(new URL("#compiler", base).href);
  const editor = await find("#editor");
  await editor.clear();
  const source = 'تابع اصلی() {\n  بنویس("نسخه A۱۲");\n  برگردان ۰;\n}';
  await editor.sendKeys(source);
  const start = source.indexOf("نسخه");
  await driver.executeScript(
    "arguments[0].setSelectionRange(arguments[1], arguments[1] + 4, 'backward')",
    editor,
    start,
  );
  await editor.sendKeys("نیم‌فاصله");
  const expected = source.replace("نسخه", "نیم‌فاصله");
  assert.equal(await editor.getProperty("value"), expected);
  assert.equal(
    await (await find("#highlight")).getProperty("textContent"),
    expected + "\n",
  );
  await capture("editor");
  await click("[data-act=build]");
  assert.equal(await editor.getProperty("value"), expected);
  await click("[data-act=run]");
  await driver.wait(
    async () => (await textOf(".status")) === "پایان اجرا",
    10000,
  );
  await click("[data-state=Terminal]");
  assert.equal(await textOf("#terminalOutput"), "نیم‌فاصله A۱۲");
  await driver.navigate().refresh();
  assert.equal(await (await find("#editor")).getProperty("value"), expected);
});

test("inspect the CPU datapath and operate the drawn gates", async () => {
  await driver.get(new URL("?native-check=circuit#trace", base).href);
  await find("[data-part=ALU]");
  await waitForPaint();
  await click("[data-part=ALU]");
  await click("[data-act=inspectLogic]");
  assert.equal(
    await (await find("#circuitName")).getProperty("value"),
    "ADD16",
  );
  await new Select(await find("#circuitName")).selectByValue("FULL");
  const wire = ".circuit-scroll path[data-source='a']";
  assert.equal(await (await find(wire)).getAttribute("data-value"), "0");
  await click("[data-pin=a]");
  assert.equal(await (await find(wire)).getAttribute("data-value"), "1");
  assert.equal(await (await find(".pin strong")).getText(), "1");
  const gate = await find("svg g[data-child=ab]");
  await driver.executeScript(
    "arguments[0].scrollIntoView({block:'center', inline:'center'})",
    gate,
  );
  const point = await driver.executeScript(
    `const root = arguments[0].ownerSVGElement;
    const rect = arguments[0].querySelector('rect').getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2);
    return arguments[0].contains(hit) &&
      [...root.querySelectorAll('path[data-source]')].every(p => p.getTotalLength() > 0)
      ? {x:Math.floor(rect.x + rect.width/2), y:Math.floor(rect.y + rect.height/2)} : null;`,
    gate,
  );
  assert.ok(
    point,
    "drawn gates must be hit-testable and wires must have length",
  );
  await capture("circuit");
  await driver.actions().move(point).click().perform();
  const xor = await find("svg g[data-child=sum]");
  await driver.executeScript("arguments[0].focus()", xor);
  await driver.actions().sendKeys(Key.ENTER).perform();
  assert.equal(await (await find("#circuitName")).getProperty("value"), "XOR");
  assert.equal(
    await driver.switchTo().activeElement().getAttribute("data-act"),
    "parent",
  );
  await driver.actions().sendKeys(Key.ENTER).perform();
  assert.equal(await (await find("#circuitName")).getProperty("value"), "HALF");
  assert.equal(
    await driver.switchTo().activeElement().getAttribute("data-child"),
    "sum",
  );
});
