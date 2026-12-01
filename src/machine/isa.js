export const isa = [
  ["NOP", ""],
  ["HALT", ""],
  ["LDI", "ri"],
  ["MOV", "rr"],
  ["LD", "rm"],
  ["ST", "rm"],
  ["ADD", "rr"],
  ["SUB", "rr"],
  ["AND", "rr"],
  ["OR", "rr"],
  ["XOR", "rr"],
  ["NOT", "r"],
  ["SHL", "r"],
  ["SHR", "r"],
  ["CMP", "rr"],
  ["JMP", "i"],
  ["JZ", "i"],
  ["JNZ", "i"],
  ["JLT", "i"],
  ["JGE", "i"],
  ["JC", "i"],
  ["PUSH", "r"],
  ["POP", "r"],
  ["CALL", "i"],
  ["RET", ""],
  ["JN", "i"],
  ["JV", "i"],
].map(([op, form], code) => ({
  op,
  form,
  code,
  size: /[im]/.test(form) ? 2 : 1,
}));
export const byOp = Object.fromEntries(isa.map((i) => [i.op, i]));
export const hex = (n) =>
  "0x" + (n & 65535).toString(16).toUpperCase().padStart(4, "0");
export const signed = (n) => (n << 16) >> 16;
export function decode(word) {
  const spec = isa[word >>> 10];
  const a = (word >>> 7) & 7,
    b = (word >>> 4) & 7;
  if (
    !spec ||
    word & 15 ||
    (a && !spec.form.startsWith("r")) ||
    (b && !["rr", "rm"].includes(spec.form))
  )
    throw Error("Invalid instruction " + hex(word));
  return { ...spec, a, b };
}
export function disassemble(word, ext = 0) {
  const { op, form, a, b } = decode(word);
  const fields = {
    "": "",
    r: " R" + a,
    rr: " R" + a + ", R" + b,
    i: " " + hex(ext),
    ri: " R" + a + ", " + hex(ext),
    rm:
      " R" +
      a +
      ", [R" +
      b +
      (ext
        ? " " + (signed(ext) < 0 ? "-" : "+") + " " + Math.abs(signed(ext))
        : "") +
      "]",
  };
  return op + fields[form];
}
