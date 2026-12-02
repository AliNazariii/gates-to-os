import {
  circuits,
  evaluate,
  truthTable,
  defineCircuit,
} from "../machine/logic.js";
import { sequentialParts, SequentialLab } from "../machine/sequential.js";
import { esc, bin, button, option, panelHead } from "./shared.js";

const parts = {
  NAND: "نقیضِ «و»",
  NOT: "وارون‌ساز",
  AND: "و",
  OR: "یا",
  NOR: "نقیضِ «یا»",
  XOR: "یای انحصاری",
  MUX: "انتخاب‌گر",
  DMUX: "توزیع‌کننده",
  HALF: "نیم‌جمع‌کننده",
  FULL: "جمع‌کنندهٔ کامل",
  ADD4: "جمع‌کنندهٔ ۴ بیتی",
  ADD16: "جمع‌کنندهٔ ۱۶ بیتی",
  AND16: "وِ ۱۶ بیتی",
  OR16: "یای ۱۶ بیتی",
  XOR16: "یای انحصاری ۱۶ بیتی",
  NOT16: "وارون‌ساز ۱۶ بیتی",
  SUB16: "تفریق‌کننده",
  INC16: "افزاینده",
  COMPARE: "مقایسه‌گر",
  SHL16: "شیفت به چپ",
  SHR16: "شیفت به راست",
  DECODER: "رمزگشا",
  ENCODER: "رمزگذار",
  ALU16: "واحد حساب و منطق ۱۶ بیتی",
  MUX16: "انتخاب‌گر ۱۶ بیتی",
  PATCH: "سیم‌کشی دو گیت",
  DFF: "فلیپ‌فلاپ D",
  BIT: "حافظهٔ یک‌بیتی",
  REGISTER: "ثبات",
  "REGISTER FILE": "بانک ثبات‌ها",
  COUNTER: "شمارنده",
  PC: "شمارندهٔ برنامه",
  RAM: "حافظهٔ خواندنی‌نوشتنی",
  ROM: "حافظهٔ فقط‌خواندنی",
};
const pins = {
  a: "ورودی اول",
  b: "ورودی دوم",
  cin: "نقلی ورودی",
  cout: "نقلی خروجی",
  sum: "حاصل جمع",
  out: "خروجی",
  op: "کد عمل",
  result: "نتیجه",
  Z: "صفر",
  C: "نقلی",
  V: "سرریز",
  N: "منفی",
  sel: "انتخاب",
  address: "نشانی",
  lines: "خطوط",
  lo: "مسیر صفر",
  hi: "مسیر یک",
  less: "کوچک‌تر",
  equal: "برابر",
};
const fa = (n) => Number(n).toLocaleString("fa-IR", { useGrouping: false });
const code = (v) => '<bdi dir="ltr">' + esc(v) + "</bdi>";
const isolate = (v) => "\u2066" + v + "\u2069";
const componentName = (id) => (parts[id] ?? id) + " · " + isolate(id);
const pinName = (id) => (pins[id] ?? id) + " · " + isolate(id.toUpperCase());

const w = (id, inputs) => ({ id, type: "NAND", inputs });
const patchPins = {
  a: "a",
  b: "b",
  c: "left.out",
  d: "left.out",
  out: "right.out",
};
function buildPatch(p) {
  return defineCircuit(
    "PATCH",
    { a: 1, b: 1 },
    { out: 1 },
    [w("left", { a: p.a, b: p.b }), w("right", { a: p.c, b: p.d })],
    { out: p.out },
    "ورودی‌های دو گیت NAND و سیم خروجی را انتخاب کنید. نتیجه را با جدول درستی بسنجید.",
  );
}
buildPatch(patchPins);
export const lab = {
  name: "NAND",
  inputs: { a: 1, b: 0 },
  stack: [],
  seq: null,
  address: 0,
  data: 1,
  enable: true,
  load: false,
  events: [],
  patch: { ...patchPins },
  error: "",
  cache: new Map(),
  patchAnswer: "",
};

export function selectCircuit(name, inputs, child = null) {
  if (child)
    lab.stack.push({ name: lab.name, inputs: { ...lab.inputs }, child });
  else lab.stack = [];
  Object.assign(lab, {
    name,
    error: "",
    events: [],
    address: 0,
    data: 1,
    enable: true,
    load: false,
  });
  lab.seq = sequentialParts[name] ? new SequentialLab(name) : null;
  lab.inputs =
    inputs ??
    Object.fromEntries(
      Object.keys(circuits[name]?.inputs ?? {}).map((k) => [k, 0]),
    );
}
export function parentCircuit() {
  const previous = lab.stack.pop();
  if (!previous) return;
  const stack = lab.stack;
  selectCircuit(previous.name, previous.inputs);
  lab.stack = stack;
  return previous.child;
}
export function patchWire(pin, value) {
  lab.patchAnswer = "";
  const next = { ...lab.patch, [pin]: value },
    previous = circuits.PATCH;
  delete circuits.PATCH;
  try {
    buildPatch(next);
    lab.patch = next;
    lab.error = "";
    lab.cache.delete("PATCH");
  } catch (e) {
    circuits.PATCH = previous;
    const instance = /\b(left|right)\b/.exec(e.message)?.[0];
    lab.error =
      "این اتصال یک حلقهٔ ترکیبی می‌سازد" +
      (instance ? " (" + isolate(instance) + ")" : "") +
      "؛ سیم‌کشی قبلی حفظ شد.";
  }
}

// Flatten only at display time. Each edge carries the selected lane's value
// and records its full source and destination port, including packed outputs.
function connections(ref, destination, values) {
  if (Array.isArray(ref))
    return ref.flatMap((lane, i) =>
      connections(lane, destination + "[" + i + "]", values),
    );
  if (typeof ref === "object") {
    if (Array.isArray(ref.bus))
      return connections(ref.bus[ref.bit], destination, values);
    const [base] = connections(ref.bus, destination, values);
    return [
      {
        ...base,
        source: base.source + "[" + ref.bit + "]",
        value: (base.value >>> ref.bit) & 1,
      },
    ];
  }
  if (typeof ref === "number")
    return [{ from: "$" + ref, source: String(ref), destination, value: ref }];
  return [
    {
      from: ref.split(".")[0],
      source: ref,
      destination,
      value: values.get(ref),
    },
  ];
}

function wiring(c, result) {
  const nodes = new Map(),
    edges = [],
    slots = new Map(),
    values = new Map(Object.entries(lab.inputs));
  function put(id, title, detail, level, type, child) {
    const row = slots.get(level) ?? 0;
    slots.set(level, row + 1);
    nodes.set(id, {
      id,
      title,
      detail,
      level,
      row,
      type,
      child,
      inPins: [],
      outPins: [],
    });
  }
  function attach(id, ports) {
    const links = Object.entries(ports).flatMap(([pin, ref]) =>
      connections(ref, pin, values),
    );
    for (const edge of links)
      if (edge.from[0] === "$" && !nodes.has(edge.from))
        put(edge.from, "ثابت", edge.source, 0, "input");
    const level =
      1 + Math.max(0, ...links.map((edge) => nodes.get(edge.from).level));
    for (const e of links) edges.push({ ...e, to: id });
    return level;
  }
  for (const [pin, v] of Object.entries(lab.inputs))
    put(pin, pins[pin] ?? pin, pin.toUpperCase() + " = " + v, 0, "input");
  for (const n of result.nodes) {
    const level = attach(n.id, n.inputs);
    put(
      n.id,
      parts[n.type] ?? n.type,
      n.id + " · " + Object.values(n.outputs).join(" / "),
      level,
      "gate",
      n.id,
    );
    for (const [pin, v] of Object.entries(n.outputs))
      values.set(n.id + "." + pin, v);
  }
  if (c.name === "NAND") {
    const level = attach("primitive", { a: "a", b: "b" });
    put("primitive", parts.NAND, "NAND · ¬(a ∧ b)", level, "gate");
    values.set("primitive.out", result.outputs.out);
  }
  const last = 1 + Math.max(...Array.from(nodes.values(), (n) => n.level));
  for (const [pin, v] of Object.entries(result.outputs)) {
    const id = "output:" + pin,
      ref = c.name === "NAND" ? "primitive.out" : c.connections[pin];
    attach(id, { [pin]: ref });
    put(id, pins[pin] ?? pin, pin.toUpperCase() + " = " + v, last, "output");
  }
  for (const e of edges) {
    const a = nodes.get(e.from),
      b = nodes.get(e.to);
    if (!a.outPins.includes(e.source)) a.outPins.push(e.source);
    if (!b.inPins.includes(e.destination)) b.inPins.push(e.destination);
  }
  return { nodes, edges, slots, last };
}

function svgText(x, y, value, rtl = false, cls = "gate-detail") {
  return `<text x="${x}" y="${y}" text-anchor="middle" direction="${rtl ? "rtl" : "ltr"}" unicode-bidi="isolate" class="${cls}" style="${rtl ? "font-family:var(--sans,system-ui),sans-serif" : ""}">${esc(value)}</text>`;
}

function graph(c, result) {
  const { nodes, edges, slots, last } = wiring(c, result);
  const box = 148,
    h = 52,
    step = 216,
    row = 79,
    lanes = [];
  // Long routes go around intervening columns in separate overhead tracks.
  for (const e of edges) {
    const a = nodes.get(e.from),
      b = nodes.get(e.to);
    if (b.level - a.level <= 1) continue;
    let lane = lanes.findIndex((spans) =>
      spans.every(([start, end]) => b.level <= start || a.level >= end),
    );
    if (lane === -1) {
      lane = lanes.length;
      lanes.push([]);
    }
    lanes[lane].push([a.level, b.level]);
    e.lane = lane;
  }
  const top = 25 + lanes.length * 7,
    width = last * step + box + 36,
    height = top + Math.max(...slots.values()) * row + 6;
  for (const n of nodes.values()) {
    n.x = 18 + n.level * step;
    n.y = top + n.row * row;
  }
  const lead = (list, item) => (list.indexOf(item) + 1) / (list.length + 1);
  function path(e) {
    const a = nodes.get(e.from),
      b = nodes.get(e.to);
    const fromPort = lead(a.outPins, e.source),
      toPort = lead(b.inPins, e.destination);
    const x = a.x + box,
      y = a.y + 8 + fromPort * (h - 16),
      end = b.x,
      ey = b.y + 8 + toPort * (h - 16);
    const left = x + 7 + fromPort * 18,
      right = end - 7 - toPort * 18;
    const turns =
      e.lane === undefined
        ? "H" + (x + (end - x) * (0.35 + 0.3 * toPort)) + "V" + ey
        : "H" + left + "V" + (9 + 7 * e.lane) + "H" + right + "V" + ey;
    const color = e.value ? "#168263" : "#9aa99e";
    return `<path data-source="${esc(e.source)}" data-target="${esc(e.to + "." + e.destination)}" data-value="${e.value}" d="M${x} ${y}${turns}H${end}" stroke="${color}" stroke-width="${e.value ? 2.45 : 1.55}" fill="none" stroke-linejoin="round"><title>${esc(e.source + " → " + e.to + "." + e.destination + " = " + e.value)}</title></path>`;
  }
  const boxes = [...nodes.values()]
    .map((n) => {
      const action = n.child
        ? 'role="button" tabindex="0" aria-label="بررسی ' +
          esc(n.title + " " + n.child) +
          '" data-child="' +
          esc(n.child) +
          '"'
        : "";
      return `<g transform="translate(${n.x} ${n.y})" ${action}><rect width="${box}" height="${h}" rx="6" fill="${n.type === "gate" ? "#e4f2e8" : "#fbfcf8"}" stroke="#748d7e"/>${svgText(box / 2, 23, n.title, true, "gate-title")}${svgText(box / 2, 42, n.detail)}</g>`;
    })
    .join("");
  const list = edges
    .map(
      (e) =>
        "<tr><td>" +
        code(e.source) +
        "</td><td>" +
        code(
          e.to.startsWith("output:")
            ? e.destination
            : e.to + "." + e.destination,
        ) +
        "</td><td>" +
        code(e.value) +
        "</td></tr>",
    )
    .join("");
  return `<div class="circuit-scroll grid-paper" dir="ltr" style="max-height:58vh"><svg role="group" aria-label="سیم‌کشی مدار؛ مسیر داده از چپ به راست است" direction="ltr" viewBox="0 0 ${width} ${height}" style="width:${width}px;min-width:${Math.ceil(width * 0.9)}px;max-width:100%;height:auto">${edges.map(path).join("")}${boxes}</svg></div>
    <details class="pad"><summary>اتصال پایه‌ها و مقدار سیم‌ها</summary><div class="scroll"><table><thead><tr><th>مبدأ</th><th>مقصد</th><th>مقدار</th></tr></thead><tbody>${list}</tbody></table></div></details>`;
}

export function drill(id) {
  const n = evaluate(lab.name, lab.inputs, true).nodes.find((n) => n.id === id);
  if (n) selectCircuit(n.type, n.values, id);
}

function seqDiagram(bank, rom, autoCount) {
  const q = bank.read(lab.address);
  const d = autoCount ? evaluate("INC16", { a: q }).outputs.sum : lab.data;
  const enable = lab.name === "DFF" || (!rom && lab.enable);
  const block = (x, y, n, v) =>
    svgText(x, y, n, true) + svgText(x, y + 21, v, false, "gate-title");
  return `<div class="grid-paper" style="overflow:auto;padding:10px" dir="ltr"><svg viewBox="0 0 640 116" width="100%" role="img" aria-label="${esc("سیگنال‌های لحظه‌ای " + parts[lab.name])}" direction="ltr" style="display:block;min-width:380px;max-width:740px;margin:auto">
    <g fill="none" stroke-width="2">${rom ? "" : `<path stroke="${d ? "#168263" : "#9aa99e"}" d="M86 46H210"/><path stroke="${enable ? "#168263" : "#9aa99e"}" d="M158 99H230V78"/><path stroke="${bank.clock ? "#aa501e" : "#9aa99e"}" d="M310 102V78"/>`}
    <path stroke="${q ? "#168263" : "#9aa99e"}" d="M431 46H560"/></g>
    <rect x="210" y="13" width="221" height="65" rx="6" fill="#e4f2e8" stroke="#748d7e"/>
    ${rom ? "" : block(57, 39, "دادهٔ ورودی", "D = " + d)}${block(320, 37, parts[lab.name], "Q[" + lab.address + "]")}${block(591, 39, "خروجی", "Q = " + q)}
    ${rom ? "" : svgText(108, 105, "EN = " + Number(enable)) + svgText(357, 106, "CLK = " + bank.clock)}
  </svg></div>`;
}

function sequential() {
  const bank = lab.seq.bank,
    rom = lab.name === "ROM",
    counter = ["COUNTER", "PC"].includes(lab.name);
  const address =
    bank.cells.length > 1
      ? `<label>نشانی <input id="seqAddress" type="number" min="0" max="${bank.cells.length - 1}" value="${lab.address}"></label>`
      : "";
  const data = rom
    ? ""
    : `<label>دادهٔ ورودی <input id="seqData" type="number" min="0" max="${bank.mask}" value="${lab.data}" ${counter && !lab.load ? "disabled" : ""}></label>`;
  const enable =
    rom || lab.name === "DFF"
      ? ""
      : `<label><input id="seqEnable" type="checkbox" ${lab.enable ? "checked" : ""}> اجازهٔ نوشتن</label>`;
  const load = counter
    ? `<label><input id="seqLoad" type="checkbox" ${lab.load ? "checked" : ""}> بارگذاری داده به‌جای شمارش</label>`
    : "";
  const description = rom
    ? "با تغییر نشانی، یکی از چهار واژهٔ ثابت را می‌خوانید."
    : lab.name === "DFF"
      ? "لبهٔ بالارونده مقدار D را در Q ثبت می‌کند. در لبهٔ پایین‌رونده مقدار Q حفظ می‌شود."
      : counter && !lab.load
        ? "در هر لبهٔ بالارونده با اجازهٔ نوشتن، شمارنده یک واحد افزایش می‌یابد."
        : "در لبهٔ بالارونده با اجازهٔ نوشتن، داده در نشانی انتخاب‌شده ثبت می‌شود. در لبهٔ پایین‌رونده مقدار حفظ می‌شود.";
  const cells = Array.from(
    bank.cells,
    (v, i) =>
      `<div class="reg ${i === lab.address ? "selected" : ""}"><small dir="ltr">Q[${i}]</small><strong>${fa(v)}</strong><code dir="ltr" style="overflow-wrap:anywhere">${bin(v, bank.width)}</code></div>`,
  ).join("");
  return (
    '<div class="panel">' +
    panelHead(componentName(lab.name), "edge") +
    '<div class="pad fields">' +
    address +
    data +
    enable +
    load +
    (rom
      ? ""
      : button(
          "clock",
          bank.clock ? "لبهٔ پایین‌رونده" : "لبهٔ بالارونده",
          "edge",
          "primary",
        )) +
    "</div>" +
    seqDiagram(bank, rom, counter && !lab.load) +
    '<div class="seq-grid">' +
    cells +
    '</div><p class="pad muted">' +
    description +
    "</p></div>" +
    (rom
      ? ""
      : '<div class="panel">' +
        panelHead("تاریخچهٔ لبه‌های کلاک", "clock") +
        '<div class="pad">' +
        (lab.events.map((e) => "<p>" + esc(e) + "</p>").join("") ||
          "یک لبهٔ کلاک اعمال کنید تا داده و تغییر خروجی را ببینید.") +
        "</div></div>")
  );
}
export function clock() {
  const b = lab.seq.bank;
  const e = lab.seq.edge(
    1 - b.clock,
    lab.address,
    lab.data,
    lab.enable,
    lab.load,
  );
  lab.events.unshift(
    (e.rising ? "لبهٔ بالارونده" : "لبهٔ پایین‌رونده") +
      " · " +
      isolate("Q[" + e.address + "]") +
      " از " +
      fa(e.before) +
      " به " +
      fa(e.after) +
      " · داده " +
      fa(e.data) +
      " · اجازهٔ نوشتن " +
      fa(e.enable),
  );
  lab.events.length = Math.min(lab.events.length, 10);
}

export function checkPatch() {
  const pass = truthTable("PATCH").every(
    ({ inputs: { a, b }, outputs: { out } }) => out === Number(!a || b),
  );
  lab.patchAnswer = pass
    ? "درست است؛ هر چهار ردیف با جدول شرطی برابرند."
    : "یک ورودی نامنطبق وجود دارد. ردیف‌های جدول را بررسی کنید.";
}
export function labPanel() {
  const names = [...Object.keys(circuits), ...Object.keys(sequentialParts)];
  const picker =
    '<div class="toolbar"><label>انتخاب قطعه <select id="circuitName">' +
    names.map((n) => option(n, componentName(n), lab.name)).join("") +
    "</select></label>" +
    (lab.stack.length
      ? button(
          "parent",
          "بازگشت به " + componentName(lab.stack.at(-1).name),
          "layers",
        )
      : "") +
    "</div>";
  if (lab.seq) return picker + sequential();
  const c = circuits[lab.name],
    result = evaluate(c.name, lab.inputs, true);
  if (!lab.cache.has(c.name)) lab.cache.set(c.name, truthTable(c.name, 8));
  const table =
    Object.values(c.inputs).reduce((n, w) => n + w, 0) <= 3
      ? "جدول درستی"
      : "نمونه‌های ورودی و خروجی";
  const columns = [...Object.keys(c.inputs), ...Object.keys(c.outputs)];
  const inputs = Object.entries(c.inputs)
    .map(
      ([pin, width]) =>
        '<label class="pin">' +
        esc(pinName(pin)) +
        (width === 1
          ? '<button id="pin-' +
            pin +
            '" data-pin="' +
            pin +
            '" aria-label="تغییر ' +
            esc(pinName(pin)) +
            '" aria-pressed="' +
            Boolean(lab.inputs[pin]) +
            '" class="bit bit-' +
            lab.inputs[pin] +
            '">' +
            lab.inputs[pin] +
            "</button>"
          : '<input id="pin-' +
            pin +
            '" data-bus="' +
            pin +
            '" type="number" min="0" max="' +
            (2 ** width - 1) +
            '" value="' +
            lab.inputs[pin] +
            '">') +
        "</label>",
    )
    .join("");
  const patch =
    c.name === "PATCH"
      ? '<div class="pad fields">' +
        Object.entries(lab.patch)
          .map(
            ([pin, ref], i) =>
              "<label>" +
              [
                "ورودی A گیت چپ",
                "ورودی B گیت چپ",
                "ورودی A گیت راست",
                "ورودی B گیت راست",
                "خروجی مدار",
              ][i] +
              ' <select dir="ltr" data-patch="' +
              pin +
              '">' +
              ["a", "b", "left.out", "right.out"]
                .map((s) => option(s, s, ref))
                .join("") +
              "</select></label>",
          )
          .join("") +
        "</div>"
      : "";
  const rows = lab.cache
    .get(c.name)
    .map(
      ({ inputs, outputs }) =>
        '<tr class="' +
        (Object.keys(inputs).every((k) => inputs[k] === lab.inputs[k])
          ? "current"
          : "") +
        '">' +
        columns
          .map((k) => "<td>" + esc(inputs[k] ?? outputs[k]) + "</td>")
          .join("") +
        "</tr>",
    )
    .join("");
  const trace =
    result.nodes
      .map(
        (n) =>
          '<button class="child" data-child="' +
          esc(n.id) +
          '"><b>' +
          code(n.id) +
          "</b><span>" +
          esc(componentName(n.type)) +
          " · " +
          code(Object.values(n.outputs).join(" / ")) +
          "</span></button>",
      )
      .join("") ||
    "<p>" +
      (c.name === "NAND"
        ? "این گیت NAND واحد پایهٔ شبیه‌ساز است."
        : "بیت‌های خروجی مستقیماً از سیم‌های ورودی گرفته می‌شوند.") +
      "</p>";
  return (
    picker +
    '<div class="panel">' +
    panelHead(
      componentName(c.name),
      "circuit",
      '<span class="tag">' + fa(result.nodes.length) + " زیرقطعه</span>",
    ) +
    '<p class="pad intro">' +
    esc(c.description) +
    "</p>" +
    patch +
    (c.name === "PATCH"
      ? '<div class="pad"><p>با همین دو گیت مدار شرطی بسازید. خروجی فقط برای A=1 و B=0 باید صفر باشد.</p>' +
        button("checkPatch", "سنجش سیم‌کشی", "circuit") +
        '<p role="status">' +
        esc(lab.patchAnswer) +
        "</p></div>"
      : "") +
    (lab.error
      ? '<p role="alert" class="pad">' + esc(lab.error) + "</p>"
      : "") +
    graph(c, result) +
    '<div class="pinbar">' +
    inputs +
    '<span class="divider"></span>' +
    Object.entries(result.outputs)
      .map(
        ([pin, v]) =>
          '<span class="pin">' +
          esc(pinName(pin)) +
          " <strong>" +
          v +
          "</strong></span>",
      )
      .join("") +
    "</div></div>" +
    '<div class="two-col"><div class="panel">' +
    panelHead(table, "layers") +
    '<div class="scroll"><table><thead><tr>' +
    columns.map((k) => "<th>" + esc(pinName(k)) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows +
    '</tbody></table></div></div><div class="panel">' +
    panelHead("ردیابی سیگنال‌ها", "trace") +
    '<div class="pad">' +
    trace +
    "</div></div></div>"
  );
}
