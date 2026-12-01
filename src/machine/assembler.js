import { byOp, disassemble } from "./isa.js";
function word(text, symbols) {
  if (Object.hasOwn(symbols, text)) return symbols[text];
  if (!/^(?:-?\d+|0x[\da-f]+|0b[01]+)$/i.test(text))
    throw Error("Unknown symbol or number " + text);
  const n = Number(text);
  if (!Number.isInteger(n) || n < -32768 || n > 65535)
    throw Error("Word out of range " + text);
  return n & 65535;
}
function reg(s) {
  if (!/^r[0-7]$/i.test(s)) throw Error("Expected R0–R7, received " + s);
  return Number(s[1]);
}
export function assemble(source) {
  const symbols = Object.create(null),
    rows = [],
    listing = [],
    words = [],
    sourceMap = [];
  let pc = 0,
    line = 0;
  try {
    for (const raw of source.split(/\r?\n/)) {
      line++;
      let code = raw.split(";")[0].trim();
      const label = code.match(/^([A-Za-z_]\w*):/);
      if (label) {
        if (Object.hasOwn(symbols, label[1]))
          throw Error("Duplicate label " + label[1]);
        symbols[label[1]] = pc;
        code = code.slice(label[0].length).trim();
      }
      if (!code) continue;
      const [, mnemonic, tail] = code.match(/^(\S+)(?:\s+(.*))?$/);
      const op = mnemonic.toUpperCase(),
        args = tail ? tail.split(",").map((s) => s.trim()) : [];
      const spec = byOp[op],
        data = op === ".WORD";
      if (!data && !spec) throw Error("Unknown opcode " + op);
      if (data ? !args.length : args.length !== spec.form.length)
        throw Error("Wrong operand count for " + op);
      rows.push({ pc, line, op, spec, data, args });
      pc += data ? args.length : spec.size;
      if (pc > 0xf000) throw Error("Program exceeds available memory");
    }
    for (const row of rows) {
      const { op, spec, args, pc } = row;
      line = row.line;
      let encoded;
      if (row.data) encoded = args.map((s) => word(s, symbols));
      else {
        const f = spec.form;
        let a = 0,
          b = 0,
          ext = 0;
        if (f.startsWith("r")) a = reg(args[0]);
        if (f === "rr") b = reg(args[1]);
        if (f.includes("i")) ext = word(args.at(-1), symbols);
        if (f === "rm") {
          const m = args[1].match(
            /^\[\s*(r[0-7])\s*(?:([+-])\s*(\d+|0x[\da-f]+))?\s*\]$/i,
          );
          if (!m) throw Error("Expected [Rn] or [Rn + offset]");
          b = reg(m[1]);
          const offset = (m[2] === "-" ? -1 : 1) * Number(m[3] ?? 0);
          if (offset < -32768 || offset > 32767)
            throw Error("Displacement out of range");
          ext = offset & 65535;
        }
        encoded = [(spec.code << 10) | (a << 7) | (b << 4)];
        if (spec.size === 2) encoded.push(ext);
      }
      words.push(...encoded);
      encoded.forEach(() => sourceMap.push(line));
      listing.push({
        pc,
        line,
        words: encoded,
        text: row.data ? ".word " + args.join(", ") : disassemble(...encoded),
        data: row.data,
      });
    }
  } catch (e) {
    throw Error("Assembly line " + line + ": " + e.message);
  }
  return { words: Uint16Array.from(words), symbols, listing, sourceMap };
}
