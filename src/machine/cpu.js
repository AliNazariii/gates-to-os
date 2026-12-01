import { alu, aluOps } from "./alu.js";
import { Bus, isDevice } from "./devices.js";
import { decode } from "./isa.js";
export const stages = ["Fetch", "Decode", "Execute", "Memory", "Write-back"];
const wrap = (n) => n & 65535;
export class CPU {
  constructor(image = [], mode = "fast") {
    this.image = Uint16Array.from(image);
    this.mode = mode;
    this.reset();
  }
  reset() {
    this.regs = new Uint16Array(8);
    this.regs[7] = 0xf000;
    this.bus = new Bus(this.image);
    this.pc = 0;
    this.ir = 0;
    this.phase = 0;
    this.cycles = 0;
    this.flags = { Z: 0, N: 0, C: 0, V: 0 };
    this.halted = false;
    this.fault = "";
    this.history = [];
    this.trace = { stage: "Reset", pc: 0, op: "", signals: [], reads: [] };
    this.context = null;
  }
  edge() {
    if (this.halted) return this.trace;
    if (!this.phase) this.context = { start: this.pc, ext: 0, edges: [] };
    const c = this.context,
      t = {
        stage: stages[this.phase],
        pc: c.start,
        op: c.op ?? "",
        signals: [],
        reads: [],
      };
    const signal = (...names) => t.signals.push(...names);
    const read = (reg) => {
      const value = this.regs[reg];
      t.reads.push({ reg, value });
      if (!t.signals.includes("regRead")) signal("regRead");
      return value;
    };
    const memory = (address, value, write = false) => {
      t.memory = { address, value, write };
      signal(write ? "memWrite" : "memRead");
      if (isDevice(address)) signal(write ? "ioWrite" : "ioRead");
    };
    try {
      if (this.phase === 0) {
        signal("pcOut", "irLoad");
        this.ir = this.bus.read(this.pc);
        memory(this.pc, this.ir);
        this.pc = wrap(this.pc + 1);
      } else if (this.phase === 1) {
        Object.assign(c, decode(this.ir));
        t.op = c.op;
        signal("decode");
        if (c.size === 2) {
          c.ext = this.bus.read(this.pc);
          signal("pcOut");
          memory(this.pc, c.ext);
          this.pc = wrap(this.pc + 1);
        }
      } else if (this.phase === 2) {
        const { op, a, b, ext } = c;
        if (aluOps.includes(op)) {
          c.alu = t.alu = alu(
            op,
            read(a),
            ["NOT", "SHL", "SHR"].includes(op) ? 0 : read(b),
            this.mode,
          );
          signal("aluEnable");
          if (op !== "CMP") c.value = c.alu.result;
        } else if (op === "LDI") c.value = ext;
        else if (op === "MOV") c.value = read(b);
        else if (op === "LD" || op === "ST") {
          c.address = wrap(read(b) + ext);
          if (op === "ST") c.store = read(a);
        } else if (op === "PUSH" || op === "CALL") {
          c.sp = c.address = wrap(read(7) - 1);
          c.store = op === "CALL" ? this.pc : read(a);
          if (op === "CALL") c.target = ext;
        } else if (op === "POP" || op === "RET") {
          c.address = read(7);
          c.sp = wrap(c.address + 1);
        } else if (op.startsWith("J")) {
          const { Z, N, V, C } = this.flags;
          t.branch = c.branch = Boolean(
            {
              JMP: 1,
              JZ: Z,
              JNZ: !Z,
              JLT: N ^ V,
              JGE: !(N ^ V),
              JC: C,
              JV: V,
              JN: N,
            }[op],
          );
          if (c.branch) c.target = ext;
        }
      } else if (this.phase === 3 && c.address !== undefined) {
        if (c.store !== undefined) {
          this.bus.write(c.address, c.store);
          memory(c.address, c.store, true);
        } else {
          const value = this.bus.read(c.address);
          memory(c.address, value);
          if (c.op === "RET") c.target = value;
          else c.value = value;
        }
        c.memory = t.memory;
        this.bus.record({ ...t.memory, pc: c.start, cycle: this.cycles + 1 });
      } else if (this.phase === 4) {
        t.writes = [];
        const commit = (reg, value) => {
          this.regs[reg] = value;
          t.write = { reg, value };
          t.writes.push(t.write);
          if (!t.signals.includes("regWrite")) signal("regWrite");
        };
        if (c.sp !== undefined) commit(7, c.sp);
        if (c.value !== undefined) commit(c.a, c.value);
        if (c.alu) this.flags = c.alu.flags;
        if (c.target !== undefined) {
          this.pc = c.target;
          signal("pcLoad");
        }
        if (c.op === "HALT") this.halted = true;
        this.bus.retired++;
        if (this.history.length === 96) this.history.shift();
        this.history.push({
          pc: c.start,
          op: c.op,
          ir: this.ir,
          ext: c.ext,
          alu: c.alu,
          memory: c.memory,
          branch: c.branch,
          writes: t.writes,
          next: this.pc,
        });
      }
    } catch (error) {
      this.fault = error.message;
      this.halted = true;
    }
    c.edges.push(t);
    this.trace = t;
    this.cycles++;
    this.phase = (this.phase + 1) % 5;
    return t;
  }
  step() {
    if (this.halted) return;
    do {
      this.edge();
    } while (this.phase && !this.halted);
  }
  run(limit = 10000, stop = () => false) {
    let count = 0;
    while (count < limit && !this.halted && !stop(this)) {
      this.step();
      count++;
    }
    return count;
  }
}
