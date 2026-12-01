import { diagnostic } from "./parser.js";
export const builtins = {
  putc: 1,
  puts: 1,
  print: 1,
  printfa: 1,
  getc: 0,
  ready: 0,
  peek: 1,
  poke: 2,
  clear: 0,
};
export function analyze(functions) {
  const signatures = new Map(Object.entries(builtins)),
    symbols = [];
  for (const f of functions) {
    if (signatures.has(f.name)) diagnostic(f, "duplicate function " + f.name);
    signatures.set(f.name, f.params.length);
  }
  if (signatures.get("main") !== 0)
    throw Error("Line 1, column 1: expected fn main()");
  for (const f of functions) {
    const scopes = [new Map()];
    let localWords = 0;
    function bind(n, offset, array = false) {
      const scope = scopes.at(-1);
      if (scope.has(n.name)) diagnostic(n, "duplicate local " + n.name);
      const entry = {
        function: f.name,
        name: n.name,
        offset,
        array,
        line: n.line,
      };
      scope.set(n.name, entry);
      symbols.push(entry);
      n.offset = offset;
    }
    function resolve(n) {
      const entry = scopes.findLast((scope) => scope.has(n.name))?.get(n.name);
      if (!entry) diagnostic(n, "unknown variable " + n.name);
      if ((n.kind === "index") !== entry.array)
        diagnostic(n, "incorrect indexing of " + n.name);
      n.offset = entry.offset;
    }
    function expression(n) {
      switch (n.kind) {
        case "var":
          resolve(n);
          break;
        case "index":
          resolve(n);
          expression(n.index);
          break;
        case "unary":
          expression(n.arg);
          break;
        case "binary":
          expression(n.left);
          expression(n.right);
          break;
        case "call":
          if (!signatures.has(n.name))
            diagnostic(n, "unknown function " + n.name);
          if (signatures.get(n.name) !== n.args.length)
            diagnostic(n, "wrong argument count for " + n.name);
          n.args.forEach(expression);
          break;
      }
    }
    function body(stmts, nested) {
      if (nested) scopes.push(new Map());
      for (const s of stmts) {
        if (s.kind === "let" || s.kind === "array") {
          if (s.value) expression(s.value);
          localWords += s.length ?? 1;
          if (localWords > 32767) diagnostic(s, "frame too large");
          bind(s, -localWords, s.kind === "array");
        } else if (s.kind === "while" || s.kind === "if") {
          expression(s.condition);
          body(s.body, true);
          body(s.other, true);
        } else {
          if (s.target) expression(s.target);
          expression(s.value);
        }
      }
      if (nested) scopes.pop();
    }
    f.params.forEach((name, i) =>
      bind({ ...f, name }, f.params.length - i + 1),
    );
    body(f.body, false);
    f.frame = localWords;
  }
  return symbols;
}
