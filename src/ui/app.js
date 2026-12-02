import { fa, names, diagnosticFa } from "./fa.js";
import { CPU } from "../machine/cpu.js";
import { assemble } from "../machine/assembler.js";
import { normalizeDigits } from "../language/parser.js";
import { compile } from "../language/compiler.js";
import { circuits, evaluate } from "../machine/logic.js";
import { circuitFor, aluInputs } from "../machine/alu.js";
import { hex } from "../machine/isa.js";
import {
  programs,
  fetchSource,
  monitorSource,
} from "../../examples/catalog.js";
import { lessons } from "./lessons.js";
import {
  lab,
  labPanel,
  selectCircuit,
  parentCircuit,
  patchWire,
  drill,
  clock,
  checkPatch,
} from "./circuit.js";
import { esc, bin, icon, button, panelHead, syntax, option } from "./shared.js";
import {
  current,
  status,
  tracePage,
  idePage,
  pipeline,
  computerPage,
  registers,
} from "./workspace.js";
const views = {
  trace: [
    "ردیاب اجرا",
    "trace",
    "برای دیدن گیت‌های یک محاسبه، در مرحلهٔ اجرا روی واحد حساب و منطق (ALU) بزنید.",
  ],
  circuit: [
    "آزمایشگاه مدار",
    "circuit",
    "ورودی را تغییر دهید و سیم‌ها را دنبال کنید. برای دیدن داخل هر قطعه، روی آن بزنید.",
  ],
  cpu: [
    "معماری رایانه",
    "cpu",
    "در هر لبهٔ ساعت ببینید پردازنده چه می‌خواند، چه محاسبه می‌کند و کجا می‌نویسد.",
  ],
  assembly: [
    "ویرایشگر اسمبلی",
    "asm",
    "برنامه را اسمبل کنید، نقطهٔ توقف بگذارید و تغییرات ثبات‌ها و حافظه را ببینید.",
  ],
  compiler: [
    "کارگاه کامپایلر",
    "compiler",
    "برنامه‌ای به زبان سید بنویسید و ببینید هر خط به کدام دستورهای رله‌ـ۱۶ تبدیل می‌شود.",
  ],
  computer: [
    "رایانهٔ مجازی",
    "terminal",
    "شِل را راه‌اندازی کنید و با نوشتن فرمان، برنامه‌ها را روی پردازندهٔ شبیه‌سازی‌شده اجرا کنید.",
  ],
  learn: [
    "مسیر یادگیری",
    "book",
    "با ۱۶ آزمایش از یک بیت شروع کنید و به اجرای یک برنامهٔ کامل برسید.",
  ],
};
const repo = "https://github.com/AliNazariii/gates-to-os";
const app = document.querySelector("#app");
const sourceCache = new Map(),
  sessions = {};
let s,
  vm = null,
  vmGeneration = 0,
  view = "trace",
  navOpen = false,
  part = "",
  notice = "",
  timer,
  chapter = 0,
  lessonResult = "",
  lessonInput = "",
  requestId = 0;
function stored(key, fallback) {
  try {
    return localStorage.getItem("relay16:" + key) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem("relay16:" + key, value);
  } catch {}
}
let completed;
try {
  completed = new Set(JSON.parse(stored("completed", "[]")));
} catch {
  completed = new Set();
}
async function source(file) {
  if (!sourceCache.has(file)) sourceCache.set(file, await fetchSource(file));
  return sourceCache.get(file);
}
function build(kind, code, program, name) {
  const compiled = kind === "language" ? compile(code) : null,
    image = compiled?.image ?? assemble(code),
    cpu = new CPU(image.words, s?.cpu.mode ?? "fast");
  return {
    kind,
    compiled,
    assemblyLines: compiled?.assembly.split("\n"),
    image,
    cpu,
    program,
    name,
    source: code,
    draft: code,
    byPc: new Map(image.listing.map((r) => [r.pc, r])),
    breaks: new Set(),
    watch: null,
    mem: 0,
    stateTab: "Registers",
    pipeline: kind === "language" ? "Assembly" : "Listing",
    running: false,
    selectedLine: null,
    listPage: null,
    onlySelected: false,
    follow: true,
  };
}
async function example(kind, id) {
  const epoch = ++requestId;
  const code = await source(id + (kind === "assembly" ? ".asm" : ".seed"));
  if (epoch !== requestId) return;
  s = build(
    kind,
    code,
    id,
    kind === "assembly"
      ? "نوشتن در پایانه"
      : (programs.find(([k]) => k === id)?.[1] ?? id),
  );
  s.draft = stored(kind + id, code);
  sessions[kind] = s;
}
function pause() {
  if (s) s.running = false;
  clearTimeout(timer);
}
function warmup() {
  const target = s.image.listing.find(
    (r) => r.sourceLine === 4 && r.text === "ADD R1, R0",
  );
  if (!target) return;
  s.cpu.run(500, (c) => c.pc === target.pc);
  s.cpu.edge();
  s.cpu.edge();
  s.cpu.edge();
}
function navigate(id, { hash = true } = {}) {
  if (!views[id]) id = "trace";
  pause();
  requestId++;
  view = id;
  navOpen = false;
  part = "";
  notice = "";
  if (id === "computer" && vm?.debug) {
    vm.debug = false;
    spinVM();
  }
  if (id === "compiler" && sessions.language) s = sessions.language;
  if (id === "assembly" && sessions.assembly) s = sessions.assembly;
  if (hash && location.hash !== "#" + id) history.pushState(null, "", "#" + id);
  document.title = views[id][0] + " · از گیت تا سیستم‌عامل";
  render();
}
function notify(text) {
  notice = text;
  render();
}
function navLink(id) {
  const [name, ico] = views[id];
  return `<a href="#${id}" data-nav="${id}" class="nav-link ${view === id ? "active" : ""}" ${view === id ? 'aria-current="page"' : ""}>${icon(ico)}<span>${name}</span></a>`;
}
function learnPage() {
  const l = lessons[chapter];
  return `<div class="course"><aside class="panel chapter-list"><h2>فصل‌ها</h2>${lessons.map((c, i) => `<button data-chapter="${i}" aria-current="${i === chapter ? "step" : "false"}"><span>${completed.has(i) ? "✓" : fa(i + 1)}</span>${esc(c.title)}</button>`).join("")}</aside><section class="panel lesson"><small class="eyebrow">فصل ${fa(chapter + 1)} از ۱۶</small><h2>${esc(l.title)}</h2><p class="lead">${esc(l.objective)}</p><p>${esc(l.explanation)}</p><h3>آزمایش</h3><p>${esc(l.experiment)}</p><h3>تمرین</h3><p>${esc(l.challenge)}</p>${
    l.kind === "circuit"
      ? Object.entries(l.starter.inputs)
          .map(
            ([k]) =>
              `<label class="lesson-pin">${k.toUpperCase()} <input type="number" data-lesson-pin="${k}" value="${lessonInput[k]}" min="0" max="${2 ** circuits[l.starter.name].inputs[k] - 1}"></label>`,
          )
          .join("")
      : `<textarea dir="${l.kind === "shell" ? "rtl" : "ltr"}" id="lessonCode" aria-label="کد تمرین" spellcheck="false">${esc(lessonInput)}</textarea>`
  }<div class="button-set">${button("validate", "بررسی پاسخ", "play", "primary")}${button("openLesson", "باز کردن در میز کار", "layers")}</div>${lessonResult ? `<p role="status" class="lesson-result">${esc(lessonResult)}</p>` : ""}<a class="source-url" href="${repo}/blob/main/${l.path}" target="_blank" rel="noopener">مشاهدهٔ پیاده‌سازی ${icon("link", 14)}</a></section></div>`;
}
function setChapter(i) {
  chapter = i;
  const l = lessons[i];
  lessonInput = l.kind === "circuit" ? { ...l.starter.inputs } : l.starter;
  lessonResult = "";
}
setChapter(0);
function partDialog() {
  if (!part) return "";
  const c = s.cpu,
    t = c.trace,
    ar = t.alu;
  const details = {
    ALU: ar
      ? `عمل ${ar.op} با ورودی ${hex(ar.a)}${["SHL", "SHR", "NOT"].includes(ar.op) ? "" : " و " + hex(ar.b)}، مقدار ${hex(ar.result)} را تولید کرد.`
      : "واحد حساب و منطق در این لبه غیرفعال است. برای دیدن مدار آن، تا مرحلهٔ اجرای یک دستور حسابی پیش بروید.",
    Registers:
      "ثبات‌های R0 تا R5 داده نگه می‌دارند. سید از R6 برای اشاره به قاب تابع و از R7 برای اشاره به بالای پشته استفاده می‌کند.",
    PC: `واکشی بعدی از ${hex(c.pc)} است. دستور فعلی از ${hex(t.pc)} آغاز شد.`,
    Control: `آخرین لبه: ${names[t.stage]}. سیگنال‌های فعال: ${t.signals.join("، ") || "هیچ‌کدام"}.`,
    Memory: t.memory
      ? `${t.memory.write ? "نوشتن" : "خواندن"} ${hex(t.memory.value)} در نشانی ${hex(t.memory.address)}.`
      : "در این لبه حافظه خوانده یا نوشته نشد.",
    "I/O": `پایانه: 0xFF00، صفحه‌کلید: 0xFF01، شمار ورودی: 0xFF02، زمان‌سنج: 0xFF03، پاک‌سازی: 0xFF04. اکنون ${fa(c.bus.keyboard.length)} واحد متنی در صف است.`,
  };
  return `<div class="backdrop"><section class="dialog panel" role="dialog" aria-modal="true" aria-labelledby="dialogTitle"><div class="panel-head"><h2 id="dialogTitle">${esc(names[part] ?? part)}</h2>${button("close", "بستن", "close")}</div><div class="pad"><p>${esc(details[part])}</p>${part === "Registers" ? registers(s) : ""}${part === "ALU" && ar ? button("inspectLogic", "باز کردن مدار " + circuitFor(ar.op, ar.a, ar.b).name, "circuit", "primary") : ""}${part === "ALU" && ar ? button("wholeALU", "دیدن مدار کامل و پرچم‌ها", "layers") : ""}${part === "Memory" ? button("openMemory", "دیدن حافظه", "memory") : ""}</div></section></div>`;
}
// A redraw must leave the active textarea attached. Recreating it discards
// the browser's undo stack, bidi selection and any in-progress composition.
function paint(markup, editor) {
  if (!editor || !["assembly", "compiler"].includes(view)) {
    app.innerHTML = markup;
    return;
  }
  const template = document.createElement("template");
  template.innerHTML = markup;
  let next = template.content.querySelector("#editor");
  if (
    editor.dataset.document !== next.dataset.document ||
    editor.value !== s.draft
  ) {
    app.replaceChildren(template.content);
    return;
  }
  // The IDE shell is stable along this branch. Refresh its siblings, from
  // the syntax highlight out through the panels, navigation and dialogs.
  let kept = editor;
  while (kept !== app) {
    const siblings = [...next.parentNode.childNodes];
    const index = siblings.indexOf(next);
    while (kept.previousSibling) kept.previousSibling.remove();
    while (kept.nextSibling) kept.nextSibling.remove();
    kept.before(...siblings.slice(0, index));
    kept.after(...siblings.slice(index + 1));
    kept = kept.parentNode;
    next = next.parentNode;
  }
}
function render() {
  const focus = document.activeElement,
    fid = focus?.id,
    sel =
      typeof focus?.selectionStart === "number"
        ? [focus.selectionStart, focus.selectionEnd, focus.selectionDirection]
        : null;
  const retained = focus?.matches(
    "#programInput,#shellInput,#watch,#memAddr,#memFind",
  )
    ? focus.value
    : null;
  const sc = focus?.scrollTop,
    edit = app.querySelector("#editor"),
    oldScroll = edit ? [edit.scrollLeft, edit.scrollTop] : null;
  const screen =
    view === "circuit"
      ? labPanel()
      : view === "computer"
        ? computerPage(vm)
        : view === "learn"
          ? learnPage()
          : ["assembly", "compiler"].includes(view)
            ? idePage(s)
            : tracePage(s, view === "cpu");
  paint(
    `<div class="layout"><aside class="sidebar ${navOpen ? "open" : ""}"><div class="brand"><img src="./mark.svg" alt=""><div><b>از گیت تا سیستم‌عامل</b><span>میز کار رایانه</span></div></div><nav aria-label="ناوبری میز کار"><h2>سخت‌افزار</h2>${["trace", "circuit", "cpu"].map(navLink).join("")}<h2>نرم‌افزار</h2>${["assembly", "compiler", "computer"].map(navLink).join("")}<h2>آموزش</h2>${navLink("learn")}</nav><div class="machine-id">${icon("cpu", 25)}<div><b>رله‌ـ۱۶</b><small>رایانهٔ آموزشی ۱۶ بیتی</small></div></div></aside><div class="workspace"><header class="topbar"><div>${button("menu", "فهرست", "menu", "mobile-menu")}<span>میز کار</span>${icon("arrow", 13)}<b>${views[view][0]}</b></div><a href="${repo}" target="_blank" rel="noopener">${icon("git", 16)} کد منبع</a></header><main id="main"><div class="page-title"><div><h1>${views[view][0]}</h1><p>${views[view][2]}</p></div>${["trace", "cpu", "assembly", "compiler"].includes(view) ? `<div class="status ${s.running ? "running" : ""}"><i></i>${status(s)}</div>` : ""}</div>${notice || s?.cpu.fault ? `<div class="notice" role="status">${esc(notice || diagnosticFa(s.cpu.fault))}</div>` : ""}${screen}</main></div></div>${partDialog()}`,
    edit,
  );
  if (fid) {
    const el = document.getElementById(fid);
    if (el && el !== focus) {
      if (retained !== null) el.value = retained;
      el.focus({ preventScroll: true });
      if (sel && typeof el.setSelectionRange === "function")
        el.setSelectionRange(...sel);
      if (sc) el.scrollTop = sc;
    }
  }
  if (oldScroll && document.querySelector("#editor")) {
    const el = document.querySelector("#editor");
    el.scrollTo(...oldScroll);
    syncScroll(el);
  }
  const sourceEditor = document.querySelector("#editor"),
    activeRow = current(s);
  const location =
    s.kind === "assembly" ? activeRow?.line : activeRow?.sourceLine;
  if (
    sourceEditor &&
    s.follow &&
    s.source === s.draft &&
    location &&
    s.lastFollow !== location &&
    fid !== "editor"
  ) {
    const height = parseFloat(getComputedStyle(sourceEditor).lineHeight),
      top = (location - 1) * height;
    if (
      top < sourceEditor.scrollTop ||
      top + height > sourceEditor.scrollTop + sourceEditor.clientHeight - 32
    )
      sourceEditor.scrollTop = Math.max(0, top - height * 2);
    syncScroll(sourceEditor);
    s.lastFollow = location;
  }
  if (part && !app.querySelector(".dialog")?.contains(document.activeElement))
    app.querySelector('[data-act="close"]')?.focus({ preventScroll: true });
  if (view === "computer") {
    const term = app.querySelector("#terminalOutput");
    if (term) term.scrollTop = term.scrollHeight;
  }
}
function run() {
  if (s.cpu.halted) {
    notify("پردازنده ایستاده است. برای اجرای دوباره، بازنشانی را بزنید.");
    return;
  }
  if (s.running) return;
  const machine = s;
  let skipFirst = s.pausedAt === s.cpu.pc,
    lastPaint = 0;
  s.pausedAt = null;
  s.running = true;
  notice = "";
  render();
  function batch() {
    if (!machine.running || machine !== s) return;
    const start = performance.now();
    for (let i = 0; i < 1200 && performance.now() - start < 9; i++) {
      const cpu = s.cpu;
      if (!skipFirst && cpu.phase === 0 && s.breaks.has(cpu.pc)) {
        s.pausedAt = cpu.pc;
        pause();
        notice = "نقطهٔ توقف در " + hex(cpu.pc);
        break;
      }
      skipFirst = false;
      cpu.edge();
      if (
        cpu.trace.memory &&
        ["Memory"].includes(cpu.trace.stage) &&
        cpu.trace.memory.address === s.watch
      ) {
        pause();
        notice = "دسترسی به نشانی زیر نظر " + hex(s.watch);
        break;
      }
      if (cpu.halted) {
        pause();
        break;
      }
    }
    if (!s.running || performance.now() - lastPaint > 120) {
      render();
      lastPaint = performance.now();
    }
    if (s.running) timer = setTimeout(batch, 8);
  }
  timer = setTimeout(batch, 0);
}
function monitorEmpty(cpu) {
  const m = cpu.context?.memory;
  return !cpu.bus.keyboard.length && m?.address === 0xff02 && m.value === 0;
}
async function boot(debug = false) {
  const generation = ++vmGeneration;
  const code = await monitorSource(source);
  if (generation !== vmGeneration) return;
  const guest = build("language", code, "monitor", "شِل و برنامه‌ها");
  guest.cpu.mode = "fast";
  vm = { cpu: guest.cpu, guest, scheduled: false, debug };
  if (debug) {
    s = sessions.language = guest;
    navigate("cpu");
  } else spinVM();
}
function spinVM(renderNow = true) {
  const v = vm;
  if (!v || v.scheduled || v.debug) return;
  v.scheduled = true;
  let total = 0;
  function tick() {
    if (v !== vm || v.debug) {
      v.scheduled = false;
      return;
    }
    const start = performance.now();
    for (
      let i = 0;
      i < 3500 &&
      !monitorEmpty(v.cpu) &&
      !v.cpu.halted &&
      performance.now() - start < 9;
      i++
    ) {
      v.cpu.step();
      total++;
    }
    if (v.cpu.halted || monitorEmpty(v.cpu) || total >= 1000000) {
      v.scheduled = false;
      if (total >= 1000000)
        notice = "اجرای مهمان به سقف دستورهای این نوبت رسید.";
      if (renderNow && view === "computer") render();
      return;
    }
    if (renderNow && view === "computer") render();
    setTimeout(tick, 0);
  }
  tick();
}
function setMemory(value) {
  value = normalizeDigits(String(value).trim());
  if (
    !/^(?:\d+|0x[\da-f]+|0b[01]+)$/i.test(String(value).trim()) ||
    +value < 0 ||
    +value > 65535
  )
    throw Error("یک عدد بین صفر و ۶۵۵۳۵ در مبنای ده، دو یا شانزده وارد کنید.");
  return Number(value);
}
async function validateLesson() {
  const l = lessons[chapter],
    index = chapter;
  let pass = false,
    actual;
  if (l.kind === "circuit") {
    actual = evaluate(l.starter.name, lessonInput).outputs;
    pass = Object.entries(l.expected).every(([k, v]) => actual[k] === v);
    if (l.starter.name === "MUX")
      pass &&=
        lessonInput.a === 0 && lessonInput.b === 1 && lessonInput.sel === 1;
    actual = Object.entries(actual)
      .map(([k, v]) => k + "=" + v)
      .join(", ");
  } else if (l.kind === "shell") {
    const p = compile(await monitorSource(source));
    const cpu = new CPU(p.image.words);
    cpu.run(30000, monitorEmpty);
    cpu.bus.enqueue(lessonInput + "\n");
    cpu.run(120000, monitorEmpty);
    actual = cpu.bus.output.split("\n").slice(3).join("\n");
    pass = actual.includes(l.expected);
  } else {
    const compiled = build(l.kind, lessonInput, "lesson", "Lesson");
    compiled.cpu.run(150000);
    if (compiled.cpu.fault) throw Error(compiled.cpu.fault);
    actual = compiled.cpu.bus.output;
    pass = compiled.cpu.halted && actual === l.expected;
  }
  if (chapter !== index) return;
  if (pass) {
    completed.add(index);
    save("completed", JSON.stringify([...completed]));
  }
  lessonResult =
    (pass ? "درست است. نتیجه: " : "دوباره امتحان کنید. نتیجه: ") +
    JSON.stringify(actual);
  render();
}
function syncScroll(el) {
  const pre = document.getElementById("highlight");
  if (pre) {
    pre.scrollTop = el.scrollTop;
    pre.scrollLeft = el.scrollLeft;
  }
}
async function action(key) {
  if (key === "menu") {
    navOpen = !navOpen;
    render();
    return;
  }
  if (key === "run") {
    run();
    return;
  }
  if (key === "pause") {
    pause();
    render();
    return;
  }
  if (key === "step" || key === "edge" || key === "reset") {
    pause();
    s.pausedAt = null;
    notice = "";
    if (key === "reset") s.cpu.reset();
    else if (key === "edge") s.cpu.edge();
    else s.cpu.step();
    s.listPage = null;
    render();
    return;
  }
  if (key === "build") {
    pause();
    const updated = build(s.kind, s.draft, s.program, s.name);
    updated.stateTab = s.stateTab;
    sessions[s.kind] = s = updated;
    notify(
      fa(s.image.words.length) + " کلمه در نشانی " + hex(0) + " بارگذاری شد.",
    );
    return;
  }
  if (key === "close") {
    const oldPart = part;
    part = "";
    render();
    app.querySelector('[data-part="' + oldPart + '"]')?.focus();
    return;
  }
  if (key === "wholeALU") {
    const a = s.cpu.trace.alu;
    selectCircuit("ALU16", aluInputs(a.op, a.a, a.b));
    navigate("circuit");
    return;
  }
  if (key === "inspectLogic") {
    const a = s.cpu.trace.alu,
      c = circuitFor(a.op, a.a, a.b);
    selectCircuit(c.name, c.inputs);
    navigate("circuit");
    return;
  }
  if (key === "openMemory") {
    part = "";
    s.stateTab = "Memory";
    s.mem = s.cpu.trace.memory?.address ?? s.mem;
    render();
    return;
  }
  if (key === "memGo")
    s.mem = setMemory(document.querySelector("#memAddr").value);
  if (key === "memSearch") {
    s.find = document.querySelector("#memFind").value;
    const value = setMemory(s.find);
    let found = false;
    for (let i = 1; i <= 65536; i++) {
      const addr = (s.mem + i) & 65535;
      if (s.cpu.bus.peek(addr) === value) {
        s.mem = addr;
        found = true;
        break;
      }
    }
    notice = found
      ? "کلمهٔ مورد نظر در این نشانی پیدا شد: " + hex(s.mem)
      : "چنین کلمه‌ای در حافظه پیدا نشد.";
  }
  if (key === "prevList" || key === "nextList")
    s.listPage = Math.max(0, s.visibleListPage + (key === "nextList" ? 1 : -1));
  if (key === "parent") {
    const child = parentCircuit();
    render();
    if (child)
      app.querySelector(`svg g[data-child="${CSS.escape(child)}"]`)?.focus();
    return;
  }
  if (key === "clock") clock();
  if (key === "checkPatch") checkPatch();
  if (key === "boot" || key === "debugBoot") {
    await boot(key === "debugBoot");
    return;
  }
  if (key === "traceGuest" && vm) {
    vm.debug = true;
    s = sessions.language = vm.guest;
    navigate("cpu");
    return;
  }
  if (key === "openSource") {
    const row = current(s);
    s.selectedLine = row?.sourceLine ?? row?.line ?? 1;
    s.onlySelected = Boolean(row);
    navigate(s.kind === "assembly" ? "assembly" : "compiler");
    return;
  }
  if (key === "toAssembly" && s.compiled) {
    pause();
    s = sessions.assembly = build(
      "assembly",
      s.compiled.assembly,
      "compiled",
      "کد تولیدشده",
    );
    navigate("assembly");
    return;
  }
  if (key === "download") {
    downloadArtifact();
    return;
  }
  if (key === "validate") {
    await validateLesson();
    return;
  }
  if (key === "openLesson") {
    const l = lessons[chapter];
    if (l.kind === "circuit") {
      selectCircuit(l.starter.name, { ...lessonInput });
      navigate("circuit");
    } else if (l.kind === "shell") {
      navigate("computer");
      await boot();
      vm.cpu.bus.enqueue(lessonInput + "\n");
      spinVM();
    } else {
      s = build(l.kind, lessonInput, "lesson", "فصل " + (chapter + 1));
      sessions[s.kind] = s;
      navigate(l.kind === "assembly" ? "assembly" : "compiler");
    }
    return;
  }
  render();
}
function downloadArtifact() {
  const type = document.getElementById("exportKind").value;
  const files = {
    source: [s.source, s.kind === "assembly" ? "asm" : "seed"],
    assembly: [s.compiled?.assembly ?? s.source, "asm"],
    hex: [Array.from(s.image.words, hex).join("\n"), "hex"],
    binary: [Array.from(s.image.words, (v) => bin(v)).join("\n"), "bin.txt"],
    listing: [
      s.image.listing
        .map((r) =>
          [
            hex(r.pc),
            r.words.map(hex).join(" "),
            r.text,
            r.line,
            r.sourceLine ?? "",
          ].join("\t"),
        )
        .join("\n"),
      "lst",
    ],
    symbols: [
      JSON.stringify(
        { assembly: s.image.symbols, source: s.compiled?.symbols ?? [] },
        null,
        2,
      ),
      "symbols.json",
    ],
  };
  const [contents, ext] = files[type];
  const blob = new Blob([contents], { type: "text/plain;charset=utf-8" }),
    url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = s.program + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function catchError(error) {
  notice = diagnosticFa(error.message || error);
  render();
}
app.addEventListener("click", async (e) => {
  const el = e.target.closest("button,a,[data-child]");
  if (!el) return;
  try {
    if (el.dataset.nav) {
      e.preventDefault();
      navigate(el.dataset.nav);
    } else if (el.dataset.act) await action(el.dataset.act);
    else if (el.dataset.part) {
      pause();
      part = el.dataset.part;
      render();
    } else if (el.dataset.state) {
      s.stateTab = el.dataset.state;
      render();
    } else if (el.dataset.pipeline) {
      s.pipeline = el.dataset.pipeline;
      render();
    } else if (el.dataset.break !== undefined) {
      const a = Number(el.dataset.break);
      if (s.breaks.has(a)) s.breaks.delete(a);
      else s.breaks.add(a);
      render();
    } else if (el.dataset.pin) {
      lab.inputs[el.dataset.pin] ^= 1;
      render();
    } else if (el.dataset.child) {
      openGate(el.dataset.child);
    } else if (el.dataset.chapter !== undefined) {
      setChapter(Number(el.dataset.chapter));
      render();
    } else if (el.dataset.command && vm) {
      vm.cpu.bus.enqueue(el.dataset.command + "\n");
      spinVM();
    }
  } catch (error) {
    catchError(error);
  }
});
app.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "editor") {
    s.draft = el.value;
    save(s.kind + s.program, el.value);
    document.querySelector("#highlight").innerHTML = syntax(el.value) + "\n";
    document.querySelector("#draftState").textContent =
      s.draft === s.source
        ? "برنامه بارگذاری شد"
        : "تغییرات هنوز ترجمه نشده‌اند";
  }
  if (el.id === "lessonCode") lessonInput = el.value;
  if (el.dataset.lessonPin)
    lessonInput[el.dataset.lessonPin] = Number(el.value);
});
app.addEventListener(
  "scroll",
  (e) => {
    if (e.target.id === "editor") syncScroll(e.target);
  },
  true,
);
app.addEventListener("keyup", (e) => {
  if (e.target.id === "editor")
    s.selectedLine = e.target.value
      .slice(0, e.target.selectionStart)
      .split("\n").length;
});
app.addEventListener("mouseup", (e) => {
  if (e.target.id === "editor") {
    const el = e.target;
    s.selectedLine = el.value.slice(0, el.selectionStart).split("\n").length;
    s.listPage = null;
    if (s.draft === s.source) {
      s.onlySelected = true;
      app.querySelector(".pipeline-panel").outerHTML = pipeline(s);
    }
  }
});
app.addEventListener("change", async (e) => {
  const el = e.target;
  try {
    if (el.id === "program") {
      pause();
      await example(s.kind, el.value);
    }
    if (el.id === "engine") s.cpu.mode = el.value;
    if (el.id === "follow") {
      s.follow = el.checked;
      s.lastFollow = null;
    }
    if (el.id === "exportKind") s.exportKind = el.value;
    if (el.id === "watch")
      s.watch = el.value.trim() ? setMemory(el.value) : null;
    if (el.id === "mapLine") {
      s.selectedLine = Math.max(1, Number(el.value));
      s.onlySelected = true;
      s.listPage = 0;
    }
    if (el.id === "mapFilter") {
      s.onlySelected = el.checked;
      s.selectedLine ??= 1;
      s.listPage = 0;
    }
    if (el.id === "circuitName") selectCircuit(el.value);
    if (el.dataset.patch) patchWire(el.dataset.patch, el.value);
    if (el.dataset.bus)
      lab.inputs[el.dataset.bus] = Math.min(
        2 ** circuits[lab.name].inputs[el.dataset.bus] - 1,
        Math.max(0, Math.floor(+el.value)),
      );
    if (el.id === "seqAddress")
      lab.address = Math.min(
        lab.seq.bank.cells.length - 1,
        Math.max(0, Math.trunc(+el.value)),
      );
    if (el.id === "seqData")
      lab.data = Math.min(
        lab.seq.bank.mask,
        Math.max(0, Math.trunc(+el.value)),
      );
    if (el.id === "seqEnable") lab.enable = el.checked;
    if (el.id === "seqLoad") lab.load = el.checked;
    if (
      el.matches(
        "textarea,#shellInput,#programInput,#memAddr,#memFind,[data-lesson-pin]",
      )
    )
      return;
    render();
  } catch (error) {
    catchError(error);
  }
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.form !== "input") return;
  const el = e.target.querySelector("input"),
    value = el.value;
  el.value = "";
  if (view === "computer" && vm) {
    vm.cpu.bus.enqueue(value + "\n");
    spinVM();
  } else {
    s.cpu.bus.enqueue(value + "\n");
    if (!s.running && !s.cpu.halted) run();
  }
});
function openGate(id) {
  drill(id);
  render();
  app.querySelector('[data-act="parent"]')?.focus();
}
document.addEventListener("keydown", (e) => {
  if (part && e.key === "Escape") action("close");
  else if (part && e.key === "Tab") {
    const buttons = [...app.querySelectorAll(".dialog button")],
      i = buttons.indexOf(document.activeElement);
    e.preventDefault();
    buttons[
      (i + buttons.length + (e.shiftKey ? -1 : 1)) % buttons.length
    ]?.focus();
  } else if (
    e.target.matches("g[data-child]") &&
    ["Enter", " "].includes(e.key)
  ) {
    e.preventDefault();
    openGate(e.target.dataset.child);
  }
});
window.addEventListener("popstate", () =>
  navigate(location.hash.slice(1) || "trace", { hash: false }),
);
async function init() {
  await example("assembly", "hello");
  await example("language", "trace");
  warmup();
  navigate(location.hash.slice(1) || "trace", { hash: false });
}
init().catch((error) => {
  app.textContent = "راه‌اندازی انجام نشد: " + diagnosticFa(error.message);
});
