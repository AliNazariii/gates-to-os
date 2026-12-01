export const aliases = {
  تابع: "fn",
  بگذار: "let",
  اگر: "if",
  وگرنه: "else",
  تا: "while",
  برگردان: "return",
  اصلی: "main",
  بنویس: "puts",
  نویسه: "putc",
  چاپ: "printfa",
  بخوان: "getc",
  آماده: "ready",
  بردار: "peek",
  بنشان: "poke",
  پاک: "clear",
};
export const normalizeDigits = (s) =>
  s.replace(/[۰-۹٠-٩]/g, (c) =>
    String(c.charCodeAt(0) - (c >= "۰" ? 0x6f0 : 0x660)),
  );
const scanner =
  /(?:\s+|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'|0[xX][\da-fA-F]+|0[bB][01]+|[0-9۰-۹٠-٩]+|[\p{L}_][\p{L}\p{M}\p{N}_\u200c]*|==|!=|<=|>=|&&|\|\||[{}()[\];,=+\-*/%<>!~&|^])/uy;
export function lex(source) {
  const tokens = [];
  let offset = 0,
    line = 1,
    col = 1;
  while (offset < source.length) {
    scanner.lastIndex = offset;
    const match = scanner.exec(source);
    if (!match)
      throw Error(
        "Line " + line + ", column " + col + ": unexpected " + source[offset],
      );
    const text = match[0];
    if (!/^\s|^\/\//.test(text))
      tokens.push({
        text: Object.hasOwn(aliases, text)
          ? aliases[text]
          : /^[0-9۰-۹٠-٩]/.test(text)
            ? normalizeDigits(text)
            : text,
        spelling: text,
        line,
        col,
      });
    const rows = text.split("\n");
    col = rows.length === 1 ? col + text.length : rows.at(-1).length + 1;
    line += rows.length - 1;
    offset += text.length;
  }
  tokens.push({ text: "<end>", line, col });
  return tokens;
}
export function diagnostic(token, msg) {
  throw Error("Line " + token.line + ", column " + token.col + ": " + msg);
}
const precedence = {
  "||": 1,
  "&&": 2,
  "|": 3,
  "^": 4,
  "&": 5,
  "==": 6,
  "!=": 6,
  "<": 7,
  "<=": 7,
  ">": 7,
  ">=": 7,
  "+": 8,
  "-": 8,
  "*": 9,
  "/": 9,
  "%": 9,
};
const keywords = new Set(["fn", "let", "return", "if", "else", "while"]);
function literal(token) {
  const value = token.text.slice(1, -1).replace(/\\(.)/g, (_, c) => {
    const escapes = {
      n: "\n",
      r: "\r",
      t: "\t",
      0: "\0",
      '"': '"',
      "'": "'",
      "\\": "\\",
    };
    if (!Object.hasOwn(escapes, c)) diagnostic(token, "unknown escape " + c);
    return escapes[c];
  });
  if (token.text.startsWith("'") && value.length !== 1)
    diagnostic(token, "character must occupy one UTF-16 word");
  return value;
}
export function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  function take(text) {
    if (peek().text !== text) return false;
    pos++;
    return true;
  }
  function expect(text) {
    if (!take(text)) diagnostic(peek(), "expected " + text);
  }
  function name() {
    const t = peek();
    if (
      !/^[\p{L}_][\p{L}\p{M}\p{N}_\u200c]*$/u.test(t.text) ||
      keywords.has(t.text)
    )
      diagnostic(t, "expected identifier");
    pos++;
    return t.text;
  }
  function list(end, read) {
    const values = [];
    if (take(end)) return values;
    do {
      values.push(read());
    } while (take(","));
    expect(end);
    return values;
  }
  function expr(min = 1) {
    const t = peek(),
      loc = { line: t.line, col: t.col };
    let left;
    if (["-", "!", "~"].includes(t.text)) {
      pos++;
      left = { kind: "unary", op: t.text, arg: expr(10), ...loc };
    } else if (take("(")) {
      left = expr();
      expect(")");
    } else if (/^\d/.test(t.text)) {
      pos++;
      const value = Number(t.text);
      if (value > 65535) diagnostic(t, "word out of range");
      left = { kind: "number", value, ...loc };
    } else if (t.text.startsWith('"') || t.text.startsWith("'")) {
      pos++;
      const v = literal(t);
      left =
        t.text[0] === "'"
          ? { kind: "number", value: v.charCodeAt(0), ...loc }
          : { kind: "string", value: v, ...loc };
    } else {
      const id = name();
      if (take("("))
        left = {
          kind: "call",
          name: id,
          args: list(")", () => expr()),
          ...loc,
        };
      else if (take("[")) {
        const index = expr();
        expect("]");
        left = { kind: "index", name: id, index, ...loc };
      } else left = { kind: "var", name: id, ...loc };
    }
    while ((precedence[peek().text] ?? 0) >= min) {
      const op = peek().text;
      pos++;
      left = {
        kind: "binary",
        op,
        left,
        right: expr(precedence[op] + 1),
        ...loc,
      };
    }
    return left;
  }
  function block() {
    expect("{");
    const body = [];
    while (!take("}")) body.push(stmt());
    return body;
  }
  function stmt() {
    const t = peek(),
      loc = { line: t.line, col: t.col };
    if (take("let")) {
      const id = name();
      if (take("[")) {
        const n = peek();
        if (!/^\d+$/.test(n.text) || +n.text < 1 || +n.text > 1024)
          diagnostic(n, "array length must be 1–1024");
        pos++;
        expect("]");
        expect(";");
        return { kind: "array", name: id, length: +n.text, ...loc };
      }
      expect("=");
      const value = expr();
      expect(";");
      return { kind: "let", name: id, value, ...loc };
    }
    if (take("return")) {
      const value = expr();
      expect(";");
      return { kind: "return", value, ...loc };
    }
    if (t.text === "if" || t.text === "while") {
      pos++;
      expect("(");
      const condition = expr();
      expect(")");
      const body = block();
      const other = t.text === "if" && take("else") ? block() : [];
      return { kind: t.text, condition, body, other, ...loc };
    }
    const target = expr();
    if (take("=")) {
      if (!["var", "index"].includes(target.kind))
        diagnostic(t, "expected assignable variable");
      const value = expr();
      expect(";");
      return { kind: "assign", target, value, ...loc };
    }
    expect(";");
    return { kind: "expression", value: target, ...loc };
  }
  const functions = [];
  while (peek().text !== "<end>") {
    const { line, col } = peek();
    expect("fn");
    const id = name();
    expect("(");
    const params = list(")", name);
    functions.push({
      kind: "function",
      name: id,
      params,
      body: block(),
      line,
      col,
    });
  }
  return functions;
}
