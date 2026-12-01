export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const bin = (n, w = 16) => Number(n).toString(2).padStart(w, "0");
const icons = {
  trace: "M3 16h4l3-10 4 14 3-10 2 6h2",
  circuit: "M3 8h5m-5 8h5m0-12h5a8 8 0 0 1 0 16H8z M21 12h2",
  cpu: "M7 6h10v12H7z M10 2v4m4-4v4m-4 12v4m4-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4",
  asm: "m7 6-5 6 5 6m10-12 5 6-5 6m-4-15-3 18",
  compiler: "m12 3 9 5-9 5-9-5z M3 12l9 5 9-5M3 16l9 5 9-5",
  terminal: "M3 4h18v16H3z m4 5 3 3-3 3m6 0h4",
  book: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14",
  play: "m7 4 13 8-13 8z",
  pause: "M7 4v16m9-16v16",
  step: "m5 5 10 7-10 7z M19 5v14",
  edge: "M2 17h6V7h8v10h6",
  reset: "M4 10a8 8 0 1 1 1 8M4 4v6h6",
  inspect: "M4 4h16v16H4z M14 4v16",
  git: "M6 4v14m0-5c0-4 11 0 11-7 M4 3h4v4H4z M4 17h4v4H4z M15 3h4v4h-4z",
  layers: "M3 7l9-4 9 4-9 4z M3 12l9 4 9-4m-18 5 9 4 9-4",
  dot: "M12 5v14m-7-7h14",
  memory: "M3 7h18v10H3z M6 17v4m4-4v4m4-4v4m4-4v4",
  menu: "M3 6h18M3 12h18M3 18h18",
  clock: "M12 3a9 9 0 1 0 .1 0 M12 7v5l4 2",
  arrow: "m9 5 7 7-7 7",
  close: "M5 5l14 14m0-14L5 19",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6",
  link: "M8 16l8-8m-7 0 3-3a4 4 0 0 1 6 6l-3 3m0 2-3 3a4 4 0 1 1-6-6l3-3",
  flag: "M5 21V4m1 1c5-5 7 4 14-1v9c-7 5-9-4-14 1",
  monitor: "M3 4h18v13H3z m5 17h8m-4-4v4",
};
export const icon = (name, size = 18) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  (icons[name] ?? icons.cpu) +
  '"/></svg>';
export const button = (action, label, ico = "", cls = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '">' +
  (ico ? icon(ico) : "") +
  esc(label) +
  "</button>";
export const option = (value, label, current) =>
  '<option value="' +
  esc(value) +
  '" ' +
  (value === current ? "selected" : "") +
  ">" +
  esc(label) +
  "</option>";
export const panelHead = (title, ico, aside = "") =>
  '<div class="panel-head"><h2>' +
  icon(ico) +
  esc(title) +
  "</h2>" +
  aside +
  "</div>";
export function syntax(source) {
  const pattern =
    /(\/\/[^\n]*|^\s*;[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(?<![\p{L}\p{N}_])(تابع|بگذار|اگر|وگرنه|تا|برگردان|چاپ|بنویس|نویسه|fn|let|if|else|while|return|LDI|LD|ST|ADD|SUB|MOV|CMP|J[A-Z]+|HALT|CALL|RET|PUSH|POP)(?![\p{L}\p{N}_])|(0x[\da-f]+|[0-9۰-۹٠-٩]+|R[0-7])/gimu;
  let out = "",
    last = 0;
  for (const m of source.matchAll(pattern)) {
    out += esc(source.slice(last, m.index));
    out +=
      '<span class="syn-' +
      (m[1] ? "comment" : m[2] ? "str" : m[3] ? "key" : "num") +
      '">' +
      esc(m[0]) +
      "</span>";
    last = m.index + m[0].length;
  }
  return out + esc(source.slice(last));
}
