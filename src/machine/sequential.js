import { evaluate } from "./logic.js";

// The DFF is the single state primitive. MUXes implement write enables.
export class ClockBank {
  constructor(words = 1, width = 1, structural = true) {
    this.cells = new Uint16Array(words);
    this.width = width;
    this.mask = 2 ** width - 1;
    this.structural = structural;
    this.clock = 0;
  }
  read(address = 0) {
    this.check(address);
    return this.cells[address];
  }
  check(address) {
    if (
      !Number.isInteger(address) ||
      address < 0 ||
      address >= this.cells.length
    )
      throw Error("Address outside bank");
  }
  drive(clock, address, data, enable) {
    this.check(address);
    const rising = !this.clock && !!clock;
    const before = this.cells[address];
    if (rising && this.structural) {
      // Sample all D inputs from the same pre-edge state before publishing any Q.
      const next = this.cells.slice();
      for (let row = 0; row < next.length; row++) {
        const selected = Number(!!enable && row === address);
        let value = 0;
        for (let i = 0; i < this.width; i++) {
          const { outputs } = evaluate("MUX", {
            a: (this.cells[row] >>> i) & 1,
            b: (data >>> i) & 1,
            sel: selected,
          });
          value |= outputs.out << i;
        }
        next[row] = value;
      }
      this.cells.set(next);
    } else if (rising && enable) this.cells[address] = data & this.mask;
    this.clock = Number(!!clock);
    return {
      rising,
      before,
      after: this.cells[address],
      address,
      data: data & this.mask,
      enable: Number(!!enable),
    };
  }
}
export const sequentialParts = {
  DFF: [1, 1],
  BIT: [1, 1],
  REGISTER: [1, 16],
  "REGISTER FILE": [8, 16],
  COUNTER: [1, 16],
  PC: [1, 16],
  RAM: [4, 4],
  ROM: [4, 4],
};
export class SequentialLab {
  constructor(name) {
    this.name = name;
    this.bank = new ClockBank(...sequentialParts[name]);
    if (name === "ROM") this.bank.cells.set([2, 3, 5, 7]);
  }
  edge(clock, address, data, enable, load = false) {
    const current = this.bank.read(address);
    if (["COUNTER", "PC"].includes(this.name) && !load)
      data = evaluate("INC16", { a: current }).outputs.sum;
    if (this.name === "DFF") enable = true;
    if (this.name === "ROM") enable = false;
    return this.bank.drive(clock, address, data, enable);
  }
}
