export const programs = [
  ["trace", "جمع دو عدد"],
  ["fib", "فیبوناچی"],
  ["hello", "سلام، دنیا!"],
  ["factorial", "فاکتوریل"],
  ["primes", "عددهای اول"],
  ["gcd", "بزرگ‌ترین مقسوم‌علیه مشترک"],
  ["sort", "مرتب‌سازی حبابی"],
  ["ascii", "پلکان نویسه‌ای"],
  ["screen", "ضربدر روی نمایشگر"],
  ["calc", "ماشین‌حساب"],
  ["guess", "بازی حدس رقم"],
  ["life", "بازی زندگی"],
];
export async function fetchSource(file) {
  const res = await fetch(new URL(file, import.meta.url));
  if (!res.ok) throw Error("بارگیری نشد: " + file + " (" + res.status + ")");
  return res.text();
}
export async function monitorSource(load = fetchSource) {
  const names = programs.map(([id]) => id).filter((id) => id !== "trace");
  const units = await Promise.all(
    names.map(async (id) => {
      const code = await load(id + ".seed");
      return (
        "// برنامهٔ " +
        id +
        "\n" +
        code.replace(/^(?:fn main|تابع اصلی)\(\)/m, "تابع app_" + id + "()")
      );
    }),
  );
  return [await load("monitor.seed"), ...units].join("\n\n");
}
