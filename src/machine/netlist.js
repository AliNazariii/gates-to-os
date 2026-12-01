import { circuits } from "./logic.js";
// Flatten structural wiring once. Each emitted pair is exactly one NAND in
// dependency order. A bit selector, bus pack or wire alias adds no operation.
function compileNetlist(name) {
  const circuit = circuits[name];
  if (!circuit) throw Error("Unknown circuit " + name);
  let next = 2;
  const gates = [];
  function lanes(ref, env) {
    if (typeof ref === "number") return [ref];
    if (typeof ref === "string") return env[ref];
    if (Array.isArray(ref)) return ref.flatMap((part) => lanes(part, env));
    return [lanes(ref.bus, env)[ref.bit]];
  }
  function expand(type, inputs) {
    if (type === "NAND") {
      const output = next++;
      gates.push(inputs.a[0], inputs.b[0]);
      return { out: [output] };
    }
    const c = circuits[type],
      env = { ...inputs };
    for (const node of c.order) {
      const pins = Object.fromEntries(
        Object.entries(node.inputs).map(([k, ref]) => [k, lanes(ref, env)]),
      );
      for (const [k, bits] of Object.entries(expand(node.type, pins)))
        env[node.id + "." + k] = bits;
    }
    return Object.fromEntries(
      Object.entries(c.connections).map(([k, ref]) => [k, lanes(ref, env)]),
    );
  }
  const inputs = Object.entries(circuit.inputs).map(([pin, width]) => [
    pin,
    Array.from({ length: width }, () => next++),
  ]);
  const firstGate = next,
    outputs = Object.entries(expand(name, Object.fromEntries(inputs)));
  const plan = Uint32Array.from(gates),
    signals = new Uint8Array(next);
  signals[1] = 1;
  function run(values) {
    for (const [key, slots] of inputs) {
      const v = values[key];
      if (!Number.isInteger(v) || v < 0 || v >= 2 ** slots.length)
        throw Error("Invalid value for " + key);
      for (let i = 0; i < slots.length; i++) signals[slots[i]] = (v >>> i) & 1;
    }
    for (let i = 0, slot = firstGate; i < plan.length; slot++, i += 2)
      signals[slot] = 1 ^ (signals[plan[i]] & signals[plan[i + 1]]);
    const result = {};
    for (const [k, slots] of outputs) {
      let v = 0;
      for (let i = 0; i < slots.length; i++) v |= signals[slots[i]] << i;
      result[k] = v;
    }
    return result;
  }
  return { run, gateCount: plan.length / 2 };
}
export { compileNetlist };
