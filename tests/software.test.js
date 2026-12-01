import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compile } from "../src/language/compiler.js";
import { CPU } from "../src/machine/cpu.js";
import { monitorSource } from "../examples/catalog.js";
const load = (f) =>
  readFile(new URL("../examples/" + f, import.meta.url), "utf8");
const expectations = {
  life: "بازی زندگی؛ برای نسل بعد Enter و برای خروج «خ» را بزنید.\nنسل ۰\nنسل ۱\n",
  trace: "۱۳\n",
  hello: "سلام، دنیا!\n",
  fib: "۰ ۱ ۱ ۲ ۳ ۵ ۸ ۱۳\n",
  factorial: "۱۲۰\n",
  primes: "۲ ۳ ۵ ۷ ۱۱ ۱۳ ۱۷ ۱۹ ۲۳ ۲۹ \n",
  gcd: "۶\n",
  sort: "۱ ۲ ۷ ۹ \n",
  ascii: "*\n**\n***\n****\n*****\n",
  screen: "تصویر آماده است.\n",
  calc: "یک محاسبه با دو رقم وارد کنید؛ مثلاً ۷*۸\n۵۶\n",
  guess: "یک رقم از صفر تا نه حدس بزنید.\nبزرگ‌تر است.\nدرست گفتید!\n",
};
for (const [id, expected] of Object.entries(expectations))
  test("Compile and execute " + id, async () => {
    const artifact = compile(await load(id + ".seed"));
    const cpu = new CPU(artifact.image.words);
    cpu.bus.enqueue(
      id === "life"
        ? "\nخ\n"
        : id === "guess"
          ? "1\n7\n"
          : id === "calc"
            ? "7*8\n"
            : "",
    );
    cpu.run(1200000);
    assert.equal(cpu.fault, "");
    assert.equal(cpu.halted, true);
    assert.equal(cpu.bus.output, expected);
    assert.equal(cpu.regs[7], 0xf000);
    if (id === "life")
      assert.deepEqual(
        [...cpu.bus.ram.subarray(0xf000, 0xf100)].flatMap((v, i) =>
          v ? [i] : [],
        ),
        [16, 18, 33, 34, 49],
      );
    if (id === "screen")
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++)
          assert.equal(
            cpu.bus.peek(0xf000 + y * 16 + x),
            Number(x === y || x + y === 15),
          );
  });
test("Guest boots, polls keyboard, dispatches all commands and returns from applications", async () => {
  const program = compile(await monitorSource(load));
  const cpu = new CPU(program.image.words);
  const idle = () =>
    cpu.pc === program.image.symbols.fn_idle && !cpu.bus.keyboard.length;
  cpu.run(50000, idle);
  assert.match(cpu.bus.output, /رله‌ـ۱۶ آماده/);
  assert.ok(idle());
  for (const [command, expect] of [
    ["راهنما", "راهنما  پژواک  پاک"],
    ["پژواک سلام 🌱", "سلام 🌱\n› "],
    ["اطلاعات", "۶۵۵۳۶ کلمه"],
    ["فهرست", "مرتب‌سازی، پله"],
    ["اجرا فیبوناچی", expectations.fib],
    [
      "mem 0",
      program.image.words[0].toLocaleString("fa-IR", { useGrouping: false }) +
        "\n› ",
    ],
    ["run missing", "برنامه پیدا نشد"],
    ["bogus", "فرمان ناشناخته"],
  ]) {
    cpu.bus.enqueue(command + "\n");
    cpu.run(150000, idle);
    assert.equal(cpu.fault, "");
    assert.ok(idle());
    assert.ok(cpu.bus.output.includes(expect), command);
  }
  cpu.bus.enqueue("clear\n");
  cpu.run(30000, idle);
  assert.equal(cpu.bus.output, "› ");
});
test("Lexical scope, signed operations, short circuit and source maps", () => {
  const src =
    "fn main() {\n let x = 7; if (1) { let x = 4; print(x); }\n print(x); print(-7 / 3); print(-7 % 3); print(-32768);\n 0 && putc(65); 1 || putc(65); print(1 / 0); return 0;\n}";
  const p = compile(src);
  const cpu = new CPU(p.image.words);
  cpu.run(20000);
  assert.equal(cpu.bus.output, "47-2-1-327680");
  assert.ok(p.image.listing.some((r) => r.sourceLine === 3));
});
for (const [source, msg] of [
  ["fn main() { let x = 1; let x = 2; }", "duplicate local"],
  ["fn main() { x = 1; }", "unknown variable"],
  ["fn main() { let x = f(1); }", "unknown function"],
  ["fn main() { getc(1); }", "wrong argument count"],
  ["fn main() { if (1) { let x = 3; } print(x); }", "unknown variable"],
  ["fn main() { let x[2]; print(x); }", "incorrect indexing"],
  ["fn main() { let x = 1 }", "expected ;"],
  ["fn main() { print(@); }", "unexpected"],
  ["fn main(a) { return a; }", "expected fn main"],
])
  test("Compiler diagnostic: " + msg + " [" + source + "]", () =>
    assert.throws(
      () => compile(source),
      (e) => e.message.includes(msg) && /Line \d+, column \d+/.test(e.message),
    ),
  );
