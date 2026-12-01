import { compileNetlist } from "./netlist.js";
const reference = compileNetlist("ALU16");
export const aluOps = [
  "ADD",
  "SUB",
  "AND",
  "OR",
  "XOR",
  "NOT",
  "SHL",
  "SHR",
  "CMP",
];
export function circuitFor(op, a, b) {
  const name = op === "CMP" ? "SUB" : op;
  const inputs = ["NOT", "SHL", "SHR"].includes(name) ? { a } : { a, b };
  if (name === "ADD") inputs.cin = 0;
  return { name: name + "16", inputs };
}
export function aluInputs(op, a, b) {
  return {
    a,
    b,
    op: ["ADD", "SUB", "AND", "OR", "XOR", "NOT", "SHL", "SHR"].indexOf(
      op === "CMP" ? "SUB" : op,
    ),
  };
}
export function alu(op, a, b, mode = "fast") {
  let result,
    carry = 0;
  if (mode === "gates") {
    const outputs = reference.run(aluInputs(op, a, b));
    const { result, Z, N, C, V } = outputs;
    return { op, a, b, result, flags: { Z, N, C, V } };
  } else {
    switch (op) {
      case "ADD":
        result = a + b;
        carry = Number(result > 65535);
        break;
      case "CMP":
      case "SUB":
        result = a - b;
        carry = Number(a >= b);
        break;
      case "AND":
        result = a & b;
        break;
      case "OR":
        result = a | b;
        break;
      case "XOR":
        result = a ^ b;
        break;
      case "NOT":
        result = ~a;
        break;
      case "SHL":
        result = a << 1;
        carry = a >>> 15;
        break;
      case "SHR":
        result = a >>> 1;
        carry = a & 1;
        break;
      default:
        throw Error("Invalid ALU operation " + op);
    }
    result &= 65535;
  }
  const overflow =
    op === "ADD"
      ? ~(a ^ b) & (a ^ result)
      : ["SUB", "CMP"].includes(op)
        ? (a ^ b) & (a ^ result)
        : 0;
  return {
    op,
    a,
    b,
    result,
    flags: {
      Z: Number(result === 0),
      N: result >>> 15,
      C: carry,
      V: (overflow >>> 15) & 1,
    },
  };
}
