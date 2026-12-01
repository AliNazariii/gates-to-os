import test from "node:test";
import assert from "node:assert/strict";
import { compile } from "../src/language/compiler.js";
import { CPU } from "../src/machine/cpu.js";
import { Bus, ports } from "../src/machine/devices.js";
import { alu, aluInputs } from "../src/machine/alu.js";
import { compileNetlist } from "../src/machine/netlist.js";
import { circuits, truthTable, evaluate } from "../src/machine/logic.js";
test("Persian keywords, Unicode identifiers, original token spelling and digit sets", () => {
  const text =
    'تابع دوبرابر(عدد) { برگردان عدد * ۲; }\nتابع اصلی() { بگذار پاسخ = دوبرابر(٢١); چاپ(پاسخ); print(پاسخ); بنویس(" جهان 🌱"); برگردان ۰; }';
  const p = compile(text),
    cpu = new CPU(p.image.words);
  cpu.run();
  assert.equal(cpu.bus.output, "۴۲42 جهان 🌱");
  assert.equal(p.tokens[0].spelling, "تابع");
  assert.equal(p.tokens[0].text, "fn");
  assert.equal(cpu.regs[7], 0xf000);
});
test("Inspecting UTF-16 keyboard words preserves surrogate pairs and queue order", () => {
  const b = new Bus();
  const sample = "گ🌱";
  b.enqueue(sample);
  for (let i = 0; i < sample.length; i++) {
    assert.equal(b.peek(ports.READY), sample.length - i);
    assert.equal(b.peek(ports.RX), sample.charCodeAt(i));
    b.write(ports.TX, b.read(ports.RX));
  }
  assert.equal(b.output, sample);
  assert.equal(b.read(ports.RX), 0);
});
test("Structural ALU carries pending flags independently of native flag formulas", () => {
  for (const [op, a, b] of [
    ["ADD", 65535, 1],
    ["ADD", 32767, 1],
    ["SUB", 32768, 1],
    ["SHR", 1, 0],
    ["CMP", 0, 1],
  ]) {
    const ref = alu(op, a, b);
    assert.deepEqual(evaluate("ALU16", aluInputs(op, a, b)).outputs, {
      result: ref.result,
      ...ref.flags,
    });
  }
});
test("Flattened NAND plans agree with hierarchical evaluation for every library component", () => {
  for (const name of Object.keys(circuits)) {
    const plan = compileNetlist(name);
    for (const { inputs, outputs } of truthTable(name, 16))
      assert.deepEqual(plan.run(inputs), outputs, name);
  }
  assert.equal(compileNetlist("NAND").gateCount, 1);
});
test("Unexecutable words stop at Decode without retiring the instruction", () => {
  const cpu = new CPU([65535]);
  cpu.step();
  assert.equal(cpu.halted, true);
  assert.equal(cpu.trace.stage, "Decode");
  assert.equal(cpu.context.edges.length, 2);
  assert.equal(cpu.bus.retired, 0);
});
