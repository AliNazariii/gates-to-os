// The wires depict transfers in the current microstep. Values inside modules
// include the persistent architectural registers as well as transient bus data.
const ink = "#172a26";
const teal = "#08775a";
const orange = "#aa501e";
const idle = "#bbc8bc";

const escapeText = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch],
  );

function hex(word) {
  return Number.isInteger(word)
    ? (word & 0xffff).toString(16).toUpperCase().padStart(4, "0")
    : "—";
}

const parts = {
  PC: "شمارندهٔ برنامه",
  Registers: "ثبات‌ها",
  Control: "واحد کنترل",
  Memory: "حافظه",
  ALU: "واحد حساب و منطق",
  "I/O": "ورودی و خروجی",
};

function label(x, y, value, kind = "detail", anchor = "start") {
  const rtl = /[\u0600-\u06ff]/u.test(value);
  // Anchor is a physical alignment within the schematic. SVG interprets
  // start/end relative to the text direction.
  const align = rtl
    ? { start: "end", end: "start", middle: "middle" }[anchor]
    : anchor;
  return `<text x="${x}" y="${y}" class="dp-${kind}" text-anchor="${align}" direction="${rtl ? "rtl" : "ltr"}" unicode-bidi="isolate">${escapeText(value)}</text>`;
}

function wire(path, active, purpose, control = false) {
  const color = active ? (control ? orange : teal) : idle;
  return `<path data-wire="${purpose}" data-active="${Boolean(active)}" d="${path}" fill="none"
    stroke="${color}" stroke-width="${active ? 2.8 : 1.6}" stroke-linejoin="round"
    ${control ? 'stroke-dasharray="4 4"' : ""}/>`;
}

function terminal(x, y, active) {
  return `<circle cx="${x}" cy="${y}" r="3" fill="${active ? teal : idle}"/>`;
}

function moduleBox({
  part,
  x,
  y,
  width,
  height,
  active,
  lines,
  polygon,
  control = false,
}) {
  const accent = control ? orange : teal;
  const border = active ? accent : "#83958b";
  const fill = active ? (control ? "#fff1df" : "#e1f3e7") : "#f8faf5";
  const shape = polygon
    ? `<path class="dp-shape" d="${polygon}" fill="${fill}" stroke="${border}" stroke-width="1.7"/>`
    : `<rect class="dp-shape" x="${x}" y="${y}" width="${width}" height="${height}" rx="7"
        fill="${fill}" stroke="${border}" stroke-width="1.7"/>`;
  // A native HTML button inside SVG supports pointer, Enter, and Space with
  // a single delegated click listener, including after a diagram refresh.
  return `<g class="dp-module" data-energized="${Boolean(active)}">${shape}${lines.join("")}
    <foreignObject x="${x}" y="${y}" width="${width}" height="${height}">
      <button xmlns="http://www.w3.org/1999/xhtml" type="button" class="dp-hit"
        data-part="${part}" aria-label="بررسی ${parts[part]}"></button>
    </foreignObject></g>`;
}

export function datapath(cpu) {
  const t = cpu.trace ?? {};
  const signals = new Set(t.signals ?? []);
  const has = (name) => signals.has(name);
  const irLoad = has("irLoad");
  const pcLoad = has("pcLoad");
  const fetchAddress = has("pcOut");
  const io = has("ioRead") || has("ioWrite");
  const memory = (has("memRead") || has("memWrite")) && !io;
  const write = has("regWrite");
  const read = has("regRead");
  const compute = has("aluEnable");
  const control = has("decode") || irLoad;
  const transfer = memory || io || irLoad || pcLoad || write;
  const regs = cpu.regs;
  const changed = t.write;
  const reads = t.reads ?? [];
  const selected = changed ?? reads[0];
  const regIndex = Number.isInteger(selected?.reg) ? selected.reg : 0;
  const regWord = selected?.value ?? regs?.[regIndex];
  const alu = t.alu;
  const flags = alu?.flags ?? cpu.flags ?? {};
  const flagText = ["Z", "N", "C", "V"]
    .map((name) => `${name}${flags[name] ? 1 : 0}`)
    .join("  ");
  const access = t.memory;
  const accessText = access
    ? `${hex(access.address)} · ${hex(access.value)}`
    : "۶۵٬۵۳۶ نشانی";
  const busText = access
    ? `داده  \u2066${hex(access.value)}\u2069`
    : "گذرگاه داده";
  const regDetail = changed ? "مقصد" : reads.length ? "خواندن" : "۸ × ۱۶ بیت";
  const op = String(t.op ?? "").slice(0, 12);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="cpu-datapath" width="100%" viewBox="0 0 820 371" direction="ltr"
      role="group" aria-label="نمودار تعاملی مسیر دادهٔ پردازنده" style="display:block;height:auto">
    <title>مسیر دادهٔ پردازنده</title>
    <desc>برای بررسی هر جزء آن را انتخاب کنید. سیم پیوستهٔ سبز مسیر دادهٔ فعال و خط‌چین نارنجی سیگنال کنترل فعال را نشان می‌دهد.</desc>
    <style>
      .cpu-datapath text {fill:${ink};pointer-events:none}
      .cpu-datapath .dp-title {font:600 19px var(--sans,system-ui),sans-serif}
      .cpu-datapath .dp-detail,.cpu-datapath .dp-value,.cpu-datapath .dp-rail {
        font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-variant-numeric:tabular-nums}
      .cpu-datapath .dp-detail {font-size:13px;fill:#455a50}
      .cpu-datapath .dp-value {font-size:16px;font-weight:600;fill:${teal}}
      .cpu-datapath .dp-rail {font-size:12px;fill:#4c6155}
      .cpu-datapath text[direction="rtl"] {font-family:var(--sans,system-ui),sans-serif}
      .cpu-datapath .dp-hit {all:unset;box-sizing:border-box;display:block;width:100%;height:100%;
        background:transparent!important;box-shadow:none!important;border:0!important;cursor:pointer}
      .cpu-datapath .dp-module:hover .dp-shape,.cpu-datapath .dp-module:focus-within .dp-shape {
        stroke:${ink};stroke-width:3}
    </style>
    ${wire("M82 54V28H700V54", fetchAddress, "pc-address")}
    ${label(400, 20, "نشانی واکشی", "rail", "middle")}
    ${wire("M111 165H335Q341 153 347 165H450Q456 153 462 165H745", transfer, "data-bus")}
    ${wire("M111 128V165", pcLoad, "pc-load")}
    ${wire("M111 165V222", irLoad, "ir-load")}
    ${wire("M488 128V165", write, "register-write")}
    ${wire("M727 128V165", memory, "memory-data")}
    ${wire("M745 165V222", io, "io-data")}
    ${wire("M341 128V216", compute && reads.length > 0, "alu-a")}
    ${wire("M456 128V216", compute && reads.length > 1, "alu-b")}
    ${wire("M202 248H246V96H301", read, "read-enable", true)}
    ${wire("M400 323V348H553V165", compute, "alu-result")}
    ${terminal(111, 165, pcLoad || irLoad)}
    ${terminal(488, 165, write)}
    ${terminal(553, 165, compute)}
    ${terminal(727, 165, memory)}
    ${terminal(745, 165, io)}
    ${label(631, 154, busText, "rail", "middle")}
    ${label(335, 203, alu ? "A " + hex(alu.a) : "A", "rail", "end")}
    ${label(462, 203, alu ? "B " + hex(alu.b) : "B", "rail")}
    ${label(466, 365, "خروجی واحد حساب و منطق", "rail", "middle")}
    ${moduleBox({
      part: "PC",
      x: 26,
      y: 54,
      width: 176,
      height: 74,
      active: fetchAddress || pcLoad,
      lines: [
        label(188, 82, parts.PC, "title", "end"),
        label(40, 110, "0x" + hex(cpu.pc), "value"),
      ],
    })}
    ${moduleBox({
      part: "Registers",
      x: 301,
      y: 54,
      width: 200,
      height: 74,
      active: read || write,
      lines: [
        label(487, 82, parts.Registers, "title", "end"),
        label(316, 110, `R${regIndex}  ${hex(regWord)}`, "value"),
        label(487, 107, regDetail, "detail", "end"),
      ],
    })}
    ${moduleBox({
      part: "Memory",
      x: 618,
      y: 54,
      width: 174,
      height: 74,
      active: memory,
      lines: [
        label(777, 82, parts.Memory, "title", "end"),
        label(633, 110, memory ? accessText : "۶۵٬۵۳۶ نشانی"),
      ],
    })}
    ${moduleBox({
      part: "Control",
      x: 26,
      y: 222,
      width: 176,
      height: 83,
      active: control || read,
      control: true,
      lines: [
        label(188, 249, parts.Control, "title", "end"),
        label(40, 275, "IR " + hex(cpu.ir), "value"),
        label(40, 294, op || "رمزگشای دستور"),
      ],
    })}
    ${moduleBox({
      part: "ALU",
      x: 302,
      y: 216,
      width: 194,
      height: 107,
      active: compute,
      polygon: "M303 216H378L400 234L422 216H495L471 323H329Z",
      lines: [
        label(400, 255, alu ? "ALU · " + alu.op : parts.ALU, "title", "middle"),
        label(
          400,
          278,
          alu ? `خروجی  \u2066${hex(alu.result)}\u2069` : "ALU",
          "detail",
          "middle",
        ),
        label(
          400,
          297,
          alu?.flags ? "پرچم‌های در انتظار ثبت" : "پرچم‌های ثبت‌شده",
          "detail",
          "middle",
        ),
        label(400, 315, flagText, "detail", "middle"),
      ],
    })}
    ${moduleBox({
      part: "I/O",
      x: 618,
      y: 222,
      width: 174,
      height: 83,
      active: io,
      lines: [
        label(777, 249, parts["I/O"], "title", "end"),
        label(633, 275, io && access ? accessText : "نگاشت‌شده به حافظه"),
        label(
          633,
          294,
          io
            ? has("ioWrite")
              ? "نوشتن در دستگاه"
              : "خواندن از دستگاه"
            : "رابط دستگاه‌ها",
        ),
      ],
    })}
  </svg>`;
}
