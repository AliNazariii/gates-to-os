import { lex, parse } from "./parser.js";
import { analyze, builtins } from "./semantic.js";
import { runtime } from "./runtime.js";
import { assemble } from "../machine/assembler.js";

export function compile(source) {
  const functionLabel = (name) =>
    /^[A-Za-z_]\w*$/.test(name) && !name.startsWith("u__")
      ? "fn_" + name
      : "fn_u__" +
        Array.from(name, (ch) => ch.codePointAt(0).toString(16)).join("_");
  const tokens = lex(source),
    ast = parse(tokens),
    symbols = analyze(ast);
  const asm = [],
    origins = [],
    used = new Set(),
    strings = new Map();
  let serial = 0,
    exit = "";
  const label = () => "branch_" + serial++;
  const emit = (line, ...instructions) => {
    for (const text of instructions) {
      asm.push(text);
      origins.push(line);
    }
  };
  const mark = (line, l) => emit(line, l + ":");
  function indexAddress(n) {
    expression(n.index);
    emit(n.line, "LDI R1, " + n.offset, "ADD R0, R1", "ADD R0, R6");
  }
  function call(n) {
    const { name, args, line } = n;
    if (Object.hasOwn(builtins, name)) {
      if (args[0]) expression(args[0]);
      if (name === "putc" || name === "clear") {
        emit(
          line,
          "LDI R1, " + (name === "clear" ? "0xff04" : "0xff00"),
          "ST R0, [R1]",
          "LDI R0, 0",
        );
      } else if (name === "getc" || name === "ready")
        emit(
          line,
          "LDI R1, " + (name === "getc" ? "0xff01" : "0xff02"),
          "LD R0, [R1]",
        );
      else if (name === "peek") emit(line, "LD R0, [R0]");
      else if (name === "poke") {
        emit(line, "PUSH R0");
        expression(args[1]);
        emit(line, "POP R1", "ST R0, [R1]", "LDI R0, 0");
      } else {
        used.add(name);
        emit(line, "CALL rt_" + name);
      }
      return;
    }
    for (const arg of args) {
      expression(arg);
      emit(line, "PUSH R0");
    }
    emit(line, "CALL " + functionLabel(name));
    if (args.length) emit(line, "LDI R1, " + args.length, "ADD R7, R1");
  }
  function expression(n) {
    const { kind, line } = n;
    if (kind === "number") emit(line, "LDI R0, " + n.value);
    else if (kind === "string") {
      if (!strings.has(n.value)) strings.set(n.value, "str_" + strings.size);
      emit(line, "LDI R0, " + strings.get(n.value));
    } else if (kind === "var")
      emit(
        line,
        "LD R0, [R6 " +
          (n.offset < 0 ? "-" : "+") +
          " " +
          Math.abs(n.offset) +
          "]",
      );
    else if (kind === "index") {
      indexAddress(n);
      emit(line, "LD R0, [R0]");
    } else if (kind === "call") call(n);
    else if (kind === "unary") {
      expression(n.arg);
      if (n.op === "~") emit(line, "NOT R0");
      if (n.op === "-") emit(line, "LDI R1, 0", "SUB R1, R0", "MOV R0, R1");
      if (n.op === "!") {
        const yes = label(),
          end = label();
        emit(
          line,
          "LDI R1, 0",
          "CMP R0, R1",
          "JZ " + yes,
          "LDI R0, 0",
          "JMP " + end,
          yes + ": LDI R0, 1",
          end + ":",
        );
      }
    } else if (kind === "binary") {
      expression(n.left);
      if (n.op === "&&" || n.op === "||") {
        const short = label(),
          end = label(),
          and = n.op === "&&";
        const branch = and ? "JZ " : "JNZ ";
        emit(line, "LDI R1, 0", "CMP R0, R1", branch + short);
        expression(n.right);
        emit(
          line,
          "LDI R1, 0",
          "CMP R0, R1",
          branch + short,
          "LDI R0, " + Number(and),
          "JMP " + end,
          short + ": LDI R0, " + Number(!and),
          end + ":",
        );
        return;
      }
      emit(line, "PUSH R0");
      expression(n.right);
      emit(line, "POP R1");
      const op = { "+": "ADD", "-": "SUB", "&": "AND", "|": "OR", "^": "XOR" }[
        n.op
      ];
      if (op) emit(line, op + " R1, R0", "MOV R0, R1");
      else if (["*", "/", "%"].includes(n.op)) {
        used.add(n.op);
        emit(line, "CALL " + (n.op === "*" ? "rt_mul" : "rt_div"));
        if (n.op === "%") emit(line, "MOV R0, R1");
      } else {
        const yes = label(),
          end = label();
        const reverse = n.op === ">" || n.op === "<=";
        const jump = {
          "==": "JZ",
          "!=": "JNZ",
          "<": "JLT",
          ">=": "JGE",
          ">": "JLT",
          "<=": "JGE",
        }[n.op];
        emit(
          line,
          reverse ? "CMP R0, R1" : "CMP R1, R0",
          jump + " " + yes,
          "LDI R0, 0",
          "JMP " + end,
          yes + ": LDI R0, 1",
          end + ":",
        );
      }
    }
  }
  function body(stmts) {
    for (const s of stmts) {
      const { kind, line } = s;
      if (kind === "while" || kind === "if") {
        const start = label(),
          otherwise = label(),
          end = label();
        mark(line, start);
        expression(s.condition);
        emit(line, "LDI R1, 0", "CMP R0, R1", "JZ " + otherwise);
        body(s.body);
        if (kind === "while") emit(line, "JMP " + start);
        else if (s.other.length) emit(line, "JMP " + end);
        mark(line, otherwise);
        body(s.other);
        mark(line, end);
      } else if (kind === "array") {
        // Clear all slots on every entry to the declaration, including loops.
        const loop = label();
        emit(
          line,
          "LDI R0, " + s.offset,
          "ADD R0, R6",
          "LDI R1, " + s.length,
          "LDI R2, 0",
          "LDI R3, 1",
          loop + ": ST R2, [R0]",
          "ADD R0, R3",
          "SUB R1, R3",
          "JNZ " + loop,
        );
      } else {
        if (kind === "assign" && s.target.kind === "index") {
          indexAddress(s.target);
          emit(line, "PUSH R0");
        }
        expression(s.value);
        if (kind === "return") emit(line, "JMP " + exit);
        if (kind === "assign" && s.target.kind === "index")
          emit(line, "POP R1", "ST R0, [R1]");
        else if (kind === "let" || kind === "assign") {
          const offset = (s.target ?? s).offset;
          emit(
            line,
            "ST R0, [R6 " +
              (offset < 0 ? "-" : "+") +
              " " +
              Math.abs(offset) +
              "]",
          );
        }
      }
    }
  }
  emit(null, "CALL fn_main", "HALT");
  for (const f of ast) {
    exit = label();
    emit(f.line, functionLabel(f.name) + ":", "PUSH R6", "MOV R6, R7");
    if (f.frame) emit(f.line, "LDI R1, " + f.frame, "SUB R7, R1");
    body(f.body);
    emit(f.line, "LDI R0, 0", exit + ":", "MOV R7, R6", "POP R6", "RET");
  }
  for (const line of runtime(used)) emit(null, line);
  for (const [value, name] of strings)
    emit(
      null,
      name +
        ": .word " +
        value
          .split("")
          .map((c) => c.charCodeAt(0))
          .concat(0)
          .join(", "),
    );
  const assembly = asm.join("\n"),
    image = assemble(assembly);
  for (const row of image.listing) row.sourceLine = origins[row.line - 1];
  return { tokens, ast, symbols, assembly, origins, image };
}
