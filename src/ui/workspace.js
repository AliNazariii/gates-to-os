import { names, fa } from "./fa.js";
import { esc, bin, button, icon, option, panelHead, syntax } from "./shared.js";
import { hex, signed, disassemble, decode } from "../machine/isa.js";
import { stages } from "../machine/cpu.js";
import { datapath } from "./datapath.js";
import { programs } from "../../examples/catalog.js";
function current(s) {
  const c = s.cpu.context;
  if (!c) return null;
  const row = s.byPc.get(c.start);
  const ir = s.cpu.ir,
    fetched = c.edges.length > 1;
  if (row && !row.data && row.words[0] === ir) {
    if (row.words.length === 1 || (fetched && row.words[1] === c.ext))
      return row;
    if (!fetched) return { ...row, text: decode(ir).op + " …", words: [ir] };
  }
  let text;
  try {
    text =
      fetched || decode(ir).size === 1
        ? disassemble(ir, c.ext)
        : decode(ir).op + " …";
  } catch {
    text = "دستور نامعتبر";
  }
  return {
    pc: c.start,
    text,
    words: fetched && c.size === 2 ? [ir, c.ext] : [ir],
    modified: true,
  };
}
function status(s) {
  return s.cpu.fault
    ? "خطا"
    : s.cpu.halted
      ? "پایان اجرا"
      : s.running
        ? "در حال اجرا"
        : "مکث";
}
function programOptions(s) {
  const list =
    s.kind === "assembly" ? [["hello", "نوشتن در پایانه"]] : programs;
  if (!list.some(([id]) => id === s.program))
    return (
      option(s.program, s.name, s.program) +
      list.map(([id, n]) => option(id, n, s.program)).join("")
    );
  return list.map(([id, n]) => option(id, n, s.program)).join("");
}
function controls(s, { picker = true, mode = true } = {}) {
  return `<div class="toolbar execution">${picker ? `<label class="program-pick">${icon("code")}<select id="program" aria-label="نمونه‌برنامه">${programOptions(s)}</select></label>` : ""}<div class="button-set">${button(s.running ? "pause" : "run", s.running ? "مکث" : "اجرا", s.running ? "pause" : "play", "primary")}${button("step", "یک دستور", "step")}${button("edge", "یک لبه", "edge")}${button("reset", "بازنشانی", "reset")}</div>${mode ? `<label class="mode"><span>ALU</span><select id="engine" aria-label="پیاده‌سازی واحد حساب و منطق">${option("fast", "سریع", s.cpu.mode)}${option("gates", "گیت‌های NAND", s.cpu.mode)}</select></label>` : ""}</div>`;
}
function sourceStrip(s) {
  const row = current(s),
    line = row?.sourceLine ?? (s.kind === "assembly" ? row?.line : null);
  const statement = row?.modified
    ? "دستور از حافظهٔ زنده خوانده شد"
    : line
      ? s.source.split("\n")[line - 1]?.trim()
      : s.cpu.trace.stage === "Reset"
        ? "آمادهٔ واکشی نخستین کلمه"
        : "کد راه‌اندازی یا کتابخانهٔ زمان اجرا";
  const w = row?.words ?? [];
  return `<div class="source-strip"><div><small>${icon("code", 15)} ${s.kind === "assembly" ? "کد اسمبلی" : "کد سید"}${line ? " · خط " + fa(line) : ""}</small><button class="statement" data-act="openSource" title="باز کردن کد در ویرایشگر">${esc(statement)} ${icon("code", 14)}</button></div><span class="strip-link">${icon("link", 16)}</span><div><small>دستور ماشین ${row ? "· " + hex(row.pc) : ""}</small><strong>${esc(row?.text ?? "—")}</strong></div><div class="encoding"><small>کلمهٔ ماشین</small><strong>${w.length ? hex(w[0]) : "—"}</strong></div></div>`;
}
function registers(s) {
  return `<div class="registers">${Array.from(s.cpu.regs, (v, i) => `<div class="reg ${s.cpu.trace.writes?.some((w) => w.reg === i) ? "selected" : ""}"><small>R${i}${i === 6 ? " / FP" : i === 7 ? " / SP" : ""}</small><strong>${hex(v)}</strong><code>${signed(v)}</code></div>`).join("")}</div>`;
}
function signalPanel(s) {
  const { cpu } = s,
    t = cpu.trace,
    c = cpu.context;
  const rows = [
    ["دستور", c?.op ?? "—"],
    ["شمارندهٔ برنامه", hex(cpu.pc)],
    ["ثبات دستور", hex(cpu.ir)],
    ["دستورهای پایان‌یافته", fa(cpu.bus.retired)],
  ];
  return `<section class="panel inspector">${panelHead("سیگنال‌های پردازنده", "inspect")}<div class="inspect-body"><div class="inspect-status"><span class="live-dot"></span>مرحلهٔ ${esc(names[t.stage])}</div><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl><h3>پرچم‌های ثبت‌شده</h3><div class="flags">${Object.entries(
    cpu.flags,
  )
    .map(([k, v]) => `<span class="${v ? "on" : ""}">${k}<b>${v}</b></span>`)
    .join(
      "",
    )}</div><h3>سیگنال‌های فعال</h3><div class="signal-tags">${t.signals.map((k) => `<code>${k}</code>`).join("") || '<span class="muted">در این لبه سیگنالی فعال نیست</span>'}</div></div></section>`;
}
function phaseRail(s) {
  const t = s.cpu.trace;
  return `<div class="stages">${stages.map((k, i) => `<span class="${k === t.stage ? "active" : ""}"><i></i>${esc(names[k] ?? k)}</span>`).join("")}</div>`;
}
function memory(s) {
  const { bus } = s.cpu,
    addr = s.mem;
  return `<div class="fields memfields"><label>نشانی <input id="memAddr" value="${hex(addr)}" size="7"></label>${button("memGo", "برو")}<label>جست‌وجوی کلمه <input id="memFind" value="${esc(s.find ?? "")}" placeholder="0x0041" size="7"></label>${button("memSearch", "یافتن بعدی")}<label>توقف هنگام دسترسی <input id="watch" placeholder="غیرفعال" value="${s.watch !== null ? hex(s.watch) : ""}" size="7"></label></div><div class="scroll"><table><thead><tr><th>نشانی</th><th>مبنای شانزده</th><th>دودویی</th><th>ده‌دهی با علامت</th></tr></thead><tbody>${Array.from(
    { length: Math.min(8, 65536 - addr) },
    (_, i) => {
      const a = addr + i,
        v = bus.peek(a);
      return `<tr class="${a === bus.lastWrite ? "current" : ""}"><td>${hex(a)}</td><td>${hex(v)}</td><td>${bin(v, 16)}</td><td>${signed(v)}</td></tr>`;
    },
  ).join(
    "",
  )}</tbody></table></div><details class="pad"><summary>تاریخچهٔ دسترسی به داده (${bus.history.length})</summary><pre>${esc(
    bus.history
      .slice(-24)
      .reverse()
      .map(
        (e) =>
          `${e.cycle}   ${e.write ? "نوشتن" : "خواندن"}   ${hex(e.address)}   ${hex(e.value)}`,
      )
      .join("\n") || "هنوز داده‌ای جابه‌جا نشده است.",
  )}</pre></details>`;
}
function statePanel(s) {
  const choice = s.stateTab;
  const hist = s.cpu.history.slice(-16).reverse();
  return `<section class="panel state">${panelHead("وضعیت رایانه", "cpu", `<span class="subtle mono">لبهٔ ${fa(s.cpu.cycles)}</span>`)}<div class="tabs">${["Registers", "Memory", "History", "Terminal"].map((k) => `<button data-state="${k}" aria-pressed="${choice === k}">${names[k] ?? k}</button>`).join("")}</div>${
    choice === "Registers"
      ? registers(s)
      : choice === "Memory"
        ? memory(s)
        : choice === "History"
          ? `<div class="scroll"><table><thead><tr><th>نشانی</th><th>دستور</th><th>تغییر ثبت‌شده</th></tr></thead><tbody>${
              hist
                .map(
                  (h) =>
                    `<tr><td>${hex(h.pc)}</td><td>${esc(disassemble(h.ir, h.ext))}</td><td>${esc(
                      h.writes
                        .map((w) => "R" + w.reg + " = " + hex(w.value))
                        .concat(
                          h.memory
                            ? [
                                `${h.memory.write ? "نوشتن" : "خواندن"} ${hex(h.memory.address)}`,
                              ]
                            : h.branch !== undefined
                              ? [
                                  h.branch
                                    ? "پرش انجام شد"
                                    : "ادامه از دستور بعدی",
                                ]
                              : [],
                        )
                        .join(", ") || "—",
                    )}</td></tr>`,
                )
                .join("") ||
              '<tr><td colspan="3">برای ثبت در تاریخچه، یک دستور اجرا کنید.</td></tr>'
            }</tbody></table></div>`
          : terminal(s.cpu, "programInput")
  }</section>`;
}
function tracePage(s, architecture = false) {
  return `${controls(s)}${sourceStrip(s)}<div class="trace-grid"><section class="panel diagram">${panelHead("مسیر دادهٔ پردازنده", "cpu", '<span class="legend"><i></i> مسیر فعال</span>')}<div class="grid-paper datapath-wrap">${datapath(s.cpu)}</div>${phaseRail(s)}</section>${signalPanel(s)}</div>${architecture ? edgePanel(s) : ""}${statePanel(s)}`;
}
function edgePanel(s) {
  const c = s.cpu.context,
    edges = c?.edges ?? [];
  const table = edges
    .map((t) => {
      const moves = t.reads.map((r) => "R" + r.reg + " = " + hex(r.value));
      if (t.alu) moves.push(`${t.alu.op} → ${hex(t.alu.result)}`);
      if (t.memory)
        moves.push(
          `${t.memory.write ? "نوشتن" : "خواندن"} ${hex(t.memory.value)} ${"در"} ${hex(t.memory.address)}`,
        );
      if (t.branch !== undefined)
        moves.push(t.branch ? "پرش انجام می‌شود" : "پرش انجام نمی‌شود");
      if (t.stage === "Decode" && c) {
        moves.push(c.op);
        if (c.form?.startsWith("r")) moves.push("A = R" + c.a);
        if (["rr", "rm"].includes(c.form)) moves.push("B = R" + c.b);
        if (c.size === 2) moves.push("EXT = " + hex(c.ext));
      }
      for (const w of t.writes ?? [])
        moves.push("R" + w.reg + " ← " + hex(w.value));
      return `<tr><td>${names[t.stage]}</td><td dir="ltr">${esc(t.signals.join(" · ") || "—")}</td><td>${moves.map((v) => "<bdi>" + esc(v) + "</bdi>").join("، ") || "—"}</td></tr>`;
    })
    .join("");
  return `<section class="panel edge-log">${panelHead("لبه‌های دستور جاری", "edge")}<div class="scroll"><table><thead><tr><th>مرحله</th><th>سیگنال‌ها</th><th>داده و تصمیم</th></tr></thead><tbody>${table || '<tr><td colspan="3">برای واکشی، یک لبه اجرا کنید.</td></tr>'}</tbody></table></div></section>`;
}
function terminal(cpu, id) {
  return `<div class="term"><pre id="terminalOutput" aria-label="خروجی پایانه">${esc(cpu.bus.output) || '<span class="dim">در انتظار خروجی…</span>'}</pre><form data-form="input"><span aria-hidden="true">›</span><input id="${id}" autocomplete="off" aria-label="ورودی صفحه‌کلید" placeholder="متن را بنویسید و Enter بزنید"><button>ارسال</button></form></div>`;
}
function editor(s) {
  const line =
    current(s)?.sourceLine ?? (s.kind === "assembly" ? current(s)?.line : null);
  return `<section class="panel editor-panel">${panelHead(s.kind === "assembly" ? "کد اسمبلی" : "کد سید", "code", `<span class="mono subtle">${esc(s.program)}.${s.kind === "assembly" ? "asm" : "seed"}</span>`)}<div class="editor-wrap"><pre id="highlight" aria-hidden="true">${
    s.draft === s.source && line
      ? s.draft
          .split("\n")
          .map((str, i) =>
            i + 1 === line ? "<mark>" + syntax(str) + "</mark>" : syntax(str),
          )
          .join("\n")
      : syntax(s.draft)
  }\n</pre><textarea id="editor" data-document="${esc(s.kind + "/" + s.program)}" aria-label="ویرایشگر کد" spellcheck="false" autocapitalize="off" wrap="off">${esc(s.draft)}</textarea></div><div class="editor-tools">${button("build", s.kind === "assembly" ? "اسمبل و بارگذاری" : "کامپایل و بارگذاری", "layers", "primary")}<span class="subtle" id="draftState">${s.draft !== s.source ? "تغییرات هنوز ترجمه نشده‌اند" : line ? "در حال اجرای خط " + fa(line) : "برنامه بارگذاری شد"}</span></div><div class="exports"><label><input id="follow" type="checkbox" ${s.follow ? "checked" : ""}> دنبال کردن خط اجرا</label><label>دریافت فایل <select id="exportKind">${[
    ["source", "منبع"],
    ["assembly", "اسمبلی"],
    ["hex", "کلمه‌های شانزدهی"],
    ["binary", "کلمه‌های دودویی"],
    ["listing", "فهرست و نگاشت خط‌ها"],
    ["symbols", "نمادها"],
  ]
    .map(([v, n]) => option(v, n, s.exportKind ?? "source"))
    .join(
      "",
    )}</select></label>${button("download", "ذخیرهٔ فایل")}${s.compiled ? button("toAssembly", "باز کردن اسمبلی تولیدشده", "asm") : ""}</div></section>`;
}
function pipeline(s) {
  const choices =
    s.kind === "assembly"
      ? ["Listing", "Symbols"]
      : ["Assembly", "Machine", "Tokens", "AST", "Symbols"];
  const choice = choices.includes(s.pipeline) ? s.pipeline : choices[0];
  const row = current(s),
    selected = s.selectedLine;
  let content;
  if (["Listing", "Assembly", "Machine"].includes(choice)) {
    const lines = s.image.listing.filter(
      (r) =>
        !s.onlySelected ||
        !selected ||
        (s.kind === "assembly" ? r.line : r.sourceLine) === selected,
    );
    const focusIndex = Math.max(
      0,
      lines.findIndex((r) => r.pc === row?.pc),
    );
    const page = s.listPage ?? Math.floor(focusIndex / 48),
      start =
        Math.max(
          0,
          Math.min(page, Math.max(0, Math.ceil(lines.length / 48) - 1)),
        ) * 48;
    content = `<div class="fields map-filter"><label>خط برنامه <input id="mapLine" aria-label="خط برنامه" type="number" min="1" value="${selected ?? 1}"></label><label><input id="mapFilter" type="checkbox" ${s.onlySelected ? "checked" : ""}> فقط همین خط</label></div><div class="listing"><table><thead><tr><th>توقف</th><th>نشانی</th><th>${choice === "Machine" ? "کلمه‌های دودویی" : "دستور"}</th><th>خط</th></tr></thead><tbody>${
      lines
        .slice(start, start + 48)
        .map(
          (r) =>
            `<tr class="${r.pc === row?.pc ? "current" : selected && (s.kind === "assembly" ? r.line : r.sourceLine) === selected ? "mapped" : ""}"><td><button class="break ${s.breaks.has(r.pc) ? "set" : ""}" data-break="${r.pc}" aria-pressed="${s.breaks.has(r.pc)}" aria-label="نقطهٔ توقف ${hex(r.pc)}">●</button></td><td>${hex(r.pc)}</td><td>${esc(choice === "Machine" ? r.words.map((v) => bin(v)).join(" ") : choice === "Assembly" ? s.assemblyLines[r.line - 1] : r.text)}</td><td>${r.sourceLine ?? (s.kind === "assembly" ? r.line : "—")}</td></tr>`,
        )
        .join("") || '<tr><td colspan="4">این خط دستور اجرایی ندارد.</td></tr>'
    }</tbody></table></div><div class="pager">${button("prevList", "قبلی")}<span>${lines.length ? start + 1 : 0}–${Math.min(start + 48, lines.length)} از ${fa(lines.length)}</span>${button("nextList", "بعدی")}</div>`;
    s.visibleListPage = start / 48;
  } else if (choice === "Symbols") {
    const vals =
      s.kind === "assembly"
        ? Object.entries(s.image.symbols).map(([name, value]) => ({
            name,
            address: hex(value),
          }))
        : s.compiled.symbols;
    content = `<pre class="code-object">${esc(JSON.stringify(vals, null, 2))}</pre>`;
  } else
    content = `<pre class="code-object">${esc(JSON.stringify(choice === "Tokens" ? s.compiled.tokens : s.compiled.ast, null, 2))}</pre>`;
  return `<section class="panel pipeline-panel">${panelHead(s.kind === "assembly" ? "دستورهای اسمبل‌شده" : "خروجی کامپایلر", "layers")}<div class="tabs">${choices.map((k) => `<button data-pipeline="${k}" aria-pressed="${choice === k}">${names[k] ?? k}</button>`).join("")}</div>${content}</section>`;
}
function idePage(s) {
  return (
    controls(s) +
    `<div class="ide-grid">${editor(s)}${pipeline(s)}</div>` +
    statePanel(s)
  );
}
function computerPage(v) {
  if (!v)
    return `<section class="panel boot-card">${icon("terminal", 38)}<h2>شِل رله‌ـ۱۶</h2><p>رایانه را از نشانی صفر راه‌اندازی کنید تا شِل آمادهٔ گرفتن فرمان شود.</p><div class="button-set">${button("boot", "راه‌اندازی رایانه", "play", "primary")}${button("debugBoot", "ردیابی از نخستین دستور", "edge")}</div></section>`;
  const pixels = Array.from(
    v.cpu.bus.ram.subarray(0xf000, 0xf100),
    (p) => `<i class="${p & 1 ? "lit" : ""}"></i>`,
  ).join("");
  return `<div class="toolbar">${button("boot", "راه‌اندازی دوباره", "reset")}${button("traceGuest", "بازرسی پردازندهٔ مهمان", "trace")}<span class="subtle mono">${fa(v.cpu.bus.retired)} دستور پایان یافته</span></div><div class="two-col computer"><section class="panel">${panelHead("پایانهٔ شِل", "terminal")}${terminal(v.cpu, "shellInput")}</section><section class="panel">${panelHead("نمایشگر پیکسلی", "monitor", '<span class="mono subtle">16 × 16</span>')}<div class="screen">${pixels}</div><p class="pad intro">با فرمان «اجرا نمایشگر» در حافظهٔ تصویری به نشانی <bdi>0xF000</bdi> رسم کنید.</p></section></div><section class="panel">${panelHead("فرمان‌های شِل", "code")}<div class="command-list">${["راهنما", "اطلاعات", "فهرست", "اجرا فیبوناچی", "پژواک سلام", "حافظه ۰", "پاک"].map((cmd) => `<button data-command="${cmd}">${cmd}</button>`).join("")}</div></section>`;
}
export {
  current,
  status,
  controls,
  tracePage,
  idePage,
  pipeline,
  computerPage,
  registers,
  phaseRail,
  terminal,
};
