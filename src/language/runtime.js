// Guest arithmetic and formatting routines. R1 is the left operand, R0 the right.
export function runtime(used) {
  const lines = [];
  const add = (source) =>
    lines.push(
      ...source
        .trim()
        .split("\n")
        .map((s) => s.trim()),
    );
  if (used.has("puts"))
    add(`
    rt_puts: MOV R1, R0
    LDI R2, 0xff00
    LDI R3, 0
    LDI R4, 1
    rt_ps_loop: LD R0, [R1]
    CMP R0, R3
    JZ rt_ps_end
    ST R0, [R2]
    ADD R1, R4
    JMP rt_ps_loop
    rt_ps_end: RET
  `);
  if (used.has("*"))
    add(`
    rt_mul: LDI R2, 0
    LDI R3, 1
    LDI R4, 0
    rt_mul_loop: CMP R0, R4
    JZ rt_mul_end
    MOV R5, R0
    AND R5, R3
    JZ rt_mul_shift
    ADD R2, R1
    rt_mul_shift: SHL R1
    SHR R0
    JMP rt_mul_loop
    rt_mul_end: MOV R0, R2
    RET
  `);
  if (used.has("/") || used.has("%"))
    add(`
    rt_div: LDI R2, 0
    LDI R3, 0
    LDI R4, 0
    LDI R5, 0
    CMP R0, R5
    JZ rt_div_zero
    JGE rt_div_left
    SUB R5, R0
    MOV R0, R5
    LDI R3, 1
    rt_div_left: LDI R5, 0
    CMP R1, R5
    JGE rt_div_loop
    SUB R5, R1
    MOV R1, R5
    LDI R4, 1
    XOR R3, R4
    rt_div_loop: CMP R1, R0
    JC rt_div_next
    LDI R5, 0
    CMP R3, R5
    JZ rt_div_rem
    SUB R5, R2
    MOV R2, R5
    rt_div_rem: LDI R5, 0
    CMP R4, R5
    JZ rt_div_end
    SUB R5, R1
    MOV R1, R5
    rt_div_end: MOV R0, R2
    RET
    rt_div_next: SUB R1, R0
    LDI R5, 1
    ADD R2, R5
    JMP rt_div_loop
    rt_div_zero: LDI R0, 0
    LDI R1, 0
    RET
  `);
  for (const [routine, zero] of [
    ["print", 48],
    ["printfa", 1776],
  ]) {
    if (!used.has(routine)) continue;
    const begin = lines.length;
    add(`
      rt_print: LDI R5, 0xff00
      LDI R3, 0
      CMP R0, R3
      JGE rt_digits
      LDI R2, 45
      ST R2, [R5]
      SUB R3, R0
      MOV R0, R3
      rt_digits: LDI R4, 0
    `);
    for (const place of [10000, 1000, 100, 10, 1]) {
      add("LDI R1, " + place + "\nLDI R2, " + zero + "\nLDI R3, 1");
      add(
        "rt_digit_" +
          place +
          ": CMP R0, R1\nJC rt_sub_" +
          place +
          "\nJMP rt_emit_" +
          place,
      );
      add(
        "rt_sub_" +
          place +
          ": SUB R0, R1\nADD R2, R3\nLDI R4, 1\nJMP rt_digit_" +
          place,
      );
      add("rt_emit_" + place + ": LDI R3, 0");
      if (place > 1) add("CMP R4, R3\nJZ rt_skip_" + place);
      add("ST R2, [R5]\nrt_skip_" + place + ":");
    }
    add("LDI R0, 0\nRET");
    if (routine === "printfa")
      for (let i = begin; i < lines.length; i++)
        lines[i] = lines[i]
          .replaceAll("rt_", "rt_fa_")
          .replace("rt_fa_print:", "rt_printfa:");
  }
  return lines;
}
