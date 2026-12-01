import test from "node:test";
import assert from "node:assert/strict";
import {
  circuits,
  evaluate,
  defineCircuit,
  truthTable,
} from "../src/machine/logic.js";
import { ClockBank, SequentialLab } from "../src/machine/sequential.js";
import { isa, decode, disassemble } from "../src/machine/isa.js";
import { assemble } from "../src/machine/assembler.js";
import { CPU } from "../src/machine/cpu.js";
const reference = {
  NAND: ({ a, b }) => ({ out: 1 - (a & b) }),
  NOT: ({ a }) => ({ out: 1 - a }),
  AND: ({ a, b }) => ({ out: a & b }),
  OR: ({ a, b }) => ({ out: a | b }),
  NOR: ({ a, b }) => ({ out: 1 - (a | b) }),
  XOR: ({ a, b }) => ({ out: a ^ b }),
  MUX: ({ a, b, sel }) => ({ out: sel ? b : a }),
  DMUX: ({ a, sel }) => ({ lo: sel ? 0 : a, hi: sel ? a : 0 }),
  DECODER: ({ address }) => ({ lines: 1 << address }),
  ENCODER: ({ lines }) => ({
    address: (lines & 12 ? 2 : 0) | (lines & 10 ? 1 : 0),
  }),
  HALF: ({ a, b }) => ({ sum: (a + b) & 1, cout: (a + b) >> 1 }),
  FULL: ({ a, b, cin }) => ({
    sum: (a + b + cin) & 1,
    cout: (a + b + cin) >> 1,
  }),
  ADD4: ({ a, b, cin }) => ({
    sum: (a + b + cin) & 15,
    cout: (a + b + cin) >> 4,
  }),
};
for (const [name, fn] of Object.entries(reference))
  test(name + " exhaustive vectors", () => {
    for (const vector of truthTable(name, 512))
      assert.deepEqual(vector.outputs, fn(vector.inputs));
  });
test("Larger buses: carry in, increment, comparator and shift lanes", () => {
  for (const a of [0, 1, 7, 0x7fff, 0x8000, 0xfffe, 0xffff])
    for (const b of [0, 1, 0x8000, 0xffff]) {
      assert.deepEqual(evaluate("COMPARE", { a, b }).outputs, {
        less: Number(a < b),
        equal: Number(a === b),
      });
      assert.deepEqual(evaluate("INC16", { a }).outputs, {
        sum: (a + 1) & 65535,
        cout: Number(a === 65535),
      });
      for (const cin of [0, 1])
        assert.deepEqual(evaluate("ADD16", { a, b, cin }).outputs, {
          sum: (a + b + cin) & 65535,
          cout: (a + b + cin) >>> 16,
        });
    }
});
test("Validate missing wires, width, instances, cycles and arbitrary component order", () => {
  const make = (nodes, inputs = { a: 1 }) =>
    defineCircuit("VALIDATION", inputs, { q: 1 }, nodes, { q: "x.out" });
  const n = (id, a) => ({ id, type: "NOT", inputs: { a } });
  for (const nodes of [
    [n("x", "x.out")],
    [n("x", "y.out"), n("y", "x.out")],
    [n("x", "unknown")],
    [n("x", "a"), n("x", "a")],
    [n("x", { bus: "a", bit: 3 })],
  ])
    assert.throws(() => make(nodes));
  assert.throws(() => make([n("x", "a")], { a: 2 }));
  assert.throws(() => evaluate("NAND", { a: 2, b: 0 }));
  make([n("x", "z.out"), n("z", "a")]);
  assert.equal(evaluate("VALIDATION", { a: 1 }).outputs.q, 1);
  delete circuits.VALIDATION;
});
test("Reference DFF bank and typed bank agree on held levels, edge, address and enable", () => {
  const ref = new ClockBank(4, 4),
    fast = new ClockBank(4, 4, false);
  for (let i = 0; i < 384; i++) {
    const args = [i % 5 < 2 ? 1 : 0, (i >> 1) % 4, (i * 7) % 16, i % 7 !== 0];
    assert.deepEqual(ref.drive(...args), fast.drive(...args));
    assert.deepEqual(ref.cells, fast.cells);
  }
  const ff = new SequentialLab("DFF");
  ff.edge(1, 0, 1, false);
  assert.equal(ff.bank.read(), 1);
  ff.edge(1, 0, 0, true);
  assert.equal(ff.bank.read(), 1);
  ff.edge(0, 0, 0, true);
  ff.edge(1, 0, 0, true);
  assert.equal(ff.bank.read(), 0);
  for (const name of ["PC", "COUNTER"]) {
    const c = new SequentialLab(name);
    c.edge(1, 0, 0, true);
    assert.equal(c.bank.read(), 1);
    c.edge(0, 0, 0, false);
    c.edge(1, 0, 99, true, true);
    assert.equal(c.bank.read(), 99);
  }
  const rom = new SequentialLab("ROM");
  rom.edge(1, 2, 0, true);
  assert.equal(rom.bank.read(2), 5);
});
for (const spec of isa)
  test(spec.op + " encode, disassemble, round-trip and retire", () => {
    const args = {
      "": "",
      r: " R3",
      rr: " R3, R2",
      i: " 0x0004",
      ri: " R3, 0x8123",
      rm: " R3, [R2 - 7]",
    };
    const image = assemble(spec.op + args[spec.form]);
    const { words } = image;
    assert.equal(words[0] >>> 10, spec.code);
    assert.equal(words.length, spec.size);
    assert.equal(decode(words[0]).op, spec.op);
    assert.deepEqual(assemble(disassemble(...words)).words, words);
    const c = new CPU(words);
    c.step();
    assert.equal(c.fault, "");
    assert.equal(c.bus.retired, 1);
    assert.equal(c.cycles, 5);
  });
for (const [op, a, b, result, flags] of [
  ["ADD", 65535, 1, 0, [1, 0, 1, 0]],
  ["ADD", 32767, 1, 32768, [0, 1, 0, 1]],
  ["SUB", 32768, 1, 32767, [0, 0, 1, 1]],
  ["CMP", 0, 1, 0, [0, 1, 0, 0]],
  ["AND", 10, 3, 2, [0, 0, 0, 0]],
  ["OR", 8, 3, 11, [0, 0, 0, 0]],
  ["XOR", 11, 3, 8, [0, 0, 0, 0]],
  ["NOT", 65535, 0, 0, [1, 0, 0, 0]],
  ["SHL", 32768, 0, 0, [1, 0, 1, 0]],
  ["SHR", 1, 0, 0, [1, 0, 1, 0]],
])
  test(op + " flags for " + a + ", " + b, () => {
    const c = new CPU(
      assemble(
        op + (["NOT", "SHL", "SHR"].includes(op) ? " R0" : " R0, R1"),
      ).words,
    );
    c.regs[0] = a;
    c.regs[1] = b;
    c.step();
    assert.equal(c.regs[0], result);
    assert.deepEqual(Object.values(c.flags), flags);
  });
for (const [op, flags, want] of [
  ["JMP", {}, true],
  ["JZ", { Z: 1 }, true],
  ["JNZ", { Z: 1 }, false],
  ["JLT", { N: 0, V: 1 }, true],
  ["JGE", { N: 1, V: 1 }, true],
  ["JC", { C: 1 }, true],
  ["JN", { N: 0 }, false],
  ["JV", { V: 1 }, true],
])
  test(op + " branch redirect and flags", () => {
    const c = new CPU(assemble(op + " 12").words);
    Object.assign(c.flags, flags);
    c.step();
    assert.equal(c.pc, want ? 12 : 2);
    assert.equal(c.history[0].branch, want);
  });
test("Timing, I/O consumption, reset, invalid opcodes and 16-bit address wrap", () => {
  const image = assemble("LD R0, [R1 - 1]\nHALT");
  const c = new CPU(image.words);
  c.regs[1] = 0xff02;
  c.bus.enqueue("AB");
  assert.equal(c.bus.peek(0xff01), 65);
  assert.equal(c.bus.peek(0xff02), 2);
  assert.equal(c.edge().stage, "Fetch");
  assert.equal(c.pc, 1);
  assert.equal(c.edge().stage, "Decode");
  assert.equal(c.pc, 2);
  assert.equal(c.edge().reads[0].reg, 1);
  const t = c.edge();
  assert.deepEqual(t.memory, { address: 0xff01, value: 65, write: false });
  assert.equal(c.regs[0], 0);
  assert.equal(c.bus.peek(0xff02), 1);
  c.edge();
  assert.equal(c.regs[0], 65);
  assert.equal(c.bus.peek(0xff03), 1);
  c.reset();
  assert.equal(c.bus.peek(0xff02), 0);
  assert.equal(c.regs[0], 0);
  assert.equal(c.pc, 0);
  c.bus.ram[65535] = 0;
  c.pc = 65535;
  c.step();
  assert.equal(c.pc, 0);
  for (const word of [65535, 1, 7 << 7]) {
    const bad = new CPU([word]);
    bad.step();
    assert.match(bad.fault, /Invalid instruction/);
    assert.equal(bad.bus.retired, 0);
  }
});
test("Forward references, case, data, source lines and invalid programs", () => {
  const image = assemble("jmp END ; skip\n.word -1, 0b10\nEND: hAlT");
  assert.equal(image.words[1], 4);
  assert.deepEqual([...image.words.slice(2)], [65535, 2, 1024]);
  assert.deepEqual(image.sourceMap, [1, 1, 2, 2, 3]);
  for (const src of [
    "nope",
    "ADD R0",
    "MOV R9, R0",
    "loop: NOP\nloop: HALT",
    "JMP missing",
    "LDI R0, 65536",
    ".word -32769",
    "LD R0, [R9]",
    "ST R1, [R2 + 32768]",
    "RET 1",
    ".word",
    "NOP\n".repeat(61441),
  ])
    assert.throws(() => assemble(src), /Assembly line/);
});
test("Deterministic random instruction streams agree across both ALUs at every retired boundary", () => {
  let seed = 0x1432;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 8;
  };
  for (let sample = 0; sample < 12; sample++) {
    const lines = Array.from(
      { length: 6 },
      (_, i) => "LDI R" + i + ", " + (next() & 65535),
    );
    lines.push("LDI R5, 0x0800");
    for (let i = 0; i < 40; i++) {
      const op = [
          "ADD",
          "SUB",
          "CMP",
          "AND",
          "OR",
          "XOR",
          "MOV",
          "SHL",
          "SHR",
          "LD",
          "ST",
        ][next() % 11],
        a = next() % 5,
        b = next() % 5;
      lines.push(
        op +
          " R" +
          a +
          (["SHL", "SHR"].includes(op)
            ? ""
            : ["LD", "ST"].includes(op)
              ? ", [R5 + " + b + "]"
              : ", R" + b),
      );
    }
    lines.push("HALT");
    const image = assemble(lines.join("\n")),
      a = new CPU(image.words),
      b = new CPU(image.words, "gates");
    do {
      a.step();
      b.step();
      assert.deepEqual(a.regs, b.regs);
      assert.deepEqual(a.flags, b.flags);
      assert.equal(a.pc, b.pc);
      assert.deepEqual(
        a.bus.ram.slice(2048, 2054),
        b.bus.ram.slice(2048, 2054),
      );
    } while (!a.halted);
  }
});
