import { performance } from "node:perf_hooks";
import os from "node:os";
import { readFile } from "node:fs/promises";
import { evaluate } from "../src/machine/logic.js";
import { compileNetlist } from "../src/machine/netlist.js";
import { CPU } from "../src/machine/cpu.js";
import { assemble } from "../src/machine/assembler.js";
import { compile } from "../src/language/compiler.js";
import { monitorSource } from "../examples/catalog.js";
const source = (f) =>
  readFile(new URL("../examples/" + f, import.meta.url), "utf8");
const monitor = await monitorSource(source);
const loop = assemble(
  "LDI R0, 0\nLDI R1, 1\nLDI R2, 64\nagain: ADD R0, R1\nCMP R0, R2\nJLT again\nHALT",
);
const image = compile(monitor).image;
function median(samples) {
  return samples.toSorted((a, b) => a - b)[Math.floor(samples.length / 2)];
}
function measure(run) {
  run();
  const samples = [];
  let value;
  for (let i = 0; i < 5; i++) {
    const start = performance.now();
    value = run();
    samples.push(performance.now() - start);
  }
  return { median_ms: +median(samples).toFixed(3), ...value };
}
function execute(mode, repetitions) {
  const c = new CPU(loop.words, mode);
  let instructions = 0;
  for (let i = 0; i < repetitions; i++) {
    c.reset();
    c.run(500);
    if (!c.halted || c.regs[0] !== 64)
      throw Error("Incorrect benchmark result");
    instructions += c.bus.retired;
  }
  return { instructions };
}
const fast = measure(() => execute("fast", 200)),
  gates = measure(() => execute("gates", 200));
for (const result of [fast, gates])
  result.instructions_per_second = Math.round(
    (result.instructions * 1000) / result.median_ms,
  );
const compileMonitor = measure(() => ({
  words: compile(monitor).image.words.length,
}));
const bootAndFib = measure(() => {
  const cpu = new CPU(image.words);
  cpu.bus.enqueue("اجرا فیبوناچی\n");
  cpu.run(
    100000,
    (c) => c.pc === image.symbols.fn_idle && !c.bus.keyboard.length,
  );
  if (!cpu.bus.output.includes("۰ ۱ ۱ ۲ ۳ ۵ ۸ ۱۳"))
    throw Error("Guest did not finish Fibonacci");
  return { instructions: cpu.bus.retired };
});
const netlist = compileNetlist("ALU16");
const vectors = Array.from({ length: 64 }, (_, i) => ({
  a: (i * 1597) & 65535,
  b: (i * 811) & 65535,
  op: i % 8,
}));
function structural(run, passes) {
  let checksum = 0;
  for (let i = 0; i < passes; i++)
    for (const pins of vectors)
      checksum = (checksum + run(pins).result) & 65535;
  return { vectors: vectors.length * passes, checksum };
}
const recursive = measure(() =>
  structural((p) => evaluate("ALU16", p).outputs, 1),
);
const flat = measure(() => structural(netlist.run, 1));
if (flat.checksum !== recursive.checksum) throw Error("ALU checksum mismatch");
console.log(
  JSON.stringify(
    {
      gateCount: netlist.gateCount,
      recursive,
      flat,
      node: process.version,
      cpu: os.cpus()[0].model,
      platform: process.platform,
      rounds: 5,
      fast,
      gates,
      compileMonitor,
      bootAndFib,
    },
    null,
    2,
  ),
);
