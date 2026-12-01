import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, truthTable } from "../src/machine/logic.js";
import { alu, aluOps } from "../src/machine/alu.js";
import { assemble } from "../src/machine/assembler.js";
import { CPU } from "../src/machine/cpu.js";
test("All eight full adder vectors use two half adders and one OR", () => {
  for (const {
    inputs: { a, b, cin },
    outputs: { sum, cout },
  } of truthTable("FULL"))
    assert.equal(cout * 2 + sum, a + b + cin);
  assert.deepEqual(
    evaluate("FULL", { a: 1, b: 0, cin: 1 }, true).nodes.map((n) => n.type),
    ["HALF", "HALF", "OR"],
  );
});
for (const mode of ["gates", "fast"])
  test("Assembled arithmetic reaches the terminal in " + mode + " mode", () => {
    const image = assemble(
      "LDI R0, 60\nLDI R1, 5\nADD R0, R1\nLDI R2, 0xff00\nST R0, [R2]\nHALT",
    );
    const cpu = new CPU(image.words, mode);
    cpu.run();
    assert.equal(cpu.bus.output, "A");
    assert.equal(cpu.cycles, 30);
    assert.equal(cpu.history[2].alu.result, 65);
  });
test("NAND-derived word operations match native arithmetic and flags", () => {
  let seed = 1303;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 16;
  };
  for (const op of aluOps)
    for (let i = 0; i < 32; i++) {
      const a = next(),
        b = next();
      assert.deepEqual(alu(op, a, b, "gates"), alu(op, a, b));
    }
});
