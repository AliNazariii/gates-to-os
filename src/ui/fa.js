export const names = {
  Registers: "ثبات‌ها",
  Memory: "حافظه",
  History: "تاریخچه",
  Terminal: "پایانه",
  Assembly: "اسمبلی",
  Machine: "کد ماشین",
  Tokens: "توکن‌ها",
  AST: "درخت نحو",
  Symbols: "جدول نمادها",
  Listing: "فهرست دستورها",
  Fetch: "واکشی",
  Decode: "رمزگشایی",
  Execute: "اجرا",
  "Write-back": "ثبت نتیجه",
  Reset: "بازنشانی",
  ALU: "واحد حساب و منطق",
  PC: "شمارندهٔ برنامه",
  Control: "واحد کنترل",
  "I/O": "ورودی و خروجی",
};
export const fa = (n) => Number(n).toLocaleString("fa-IR");
export function diagnosticFa(message) {
  const translations = {
    "Word out of range": "مقدار خارج از محدودهٔ کلمه است",
    "word out of range": "مقدار خارج از محدودهٔ کلمه است",
    "expected fn main()": "تابع اصلی بدون پارامتر لازم است",
    "duplicate function": "نام تابع تکراری است",
    "duplicate local": "نام محلی تکراری است",
    "frame too large": "اندازهٔ قاب پشته بیش از حد مجاز است",
    "unknown variable": "متغیر تعریف نشده است",
    "incorrect indexing of": "اندیس‌گذاری نامعتبر برای",
    "unknown function": "تابع تعریف نشده است",
    "wrong argument count for": "تعداد آرگومان‌ها نادرست است برای",
    "expected assignable variable":
      "سمت چپ انتساب باید متغیر یا عضو آرایه باشد",
    "expected identifier": "یک نام لازم است",
    "array length must be 1–1024": "طول آرایه باید بین ۱ تا ۱۰۲۴ باشد",
    "character must occupy one UTF-16 word":
      "نویسه باید در یک کلمهٔ ۱۶ بیتی جا شود",
    "unknown escape": "دنبالهٔ گریز ناشناخته است",
    "Unknown symbol or number": "نام یا عدد ناشناخته است",
    "Expected R0–R7, received": "ثبات باید از R0 تا R7 باشد، ورودی",
    "Duplicate label": "برچسب تکراری است",
    "Unknown opcode": "دستور ناشناخته است",
    "Wrong operand count for": "تعداد عملوندها نادرست است برای",
    "Program exceeds available memory":
      "برنامه از ظرفیت حافظهٔ قابل بارگذاری بزرگ‌تر است",
    "Expected [Rn] or [Rn + offset]":
      "عملوند حافظه باید به شکل [Rn] یا [Rn + offset] باشد",
    "Displacement out of range": "جابجایی خارج از محدوده است",
    "Invalid instruction": "کد دستور نامعتبر است",
    "Invalid value for": "مقدار نامعتبر برای",
    unexpected: "ورودی پیش‌بینی‌نشده",
    expected: "مورد انتظار",
  };
  let s = String(message)
    .replace(/Assembly line (\d+): /, (_, n) => "خط " + fa(n) + " اسمبلی — ")
    .replace(
      /Line (\d+), column (\d+): /,
      (_, l, c) => "خط " + fa(l) + "، ستون " + fa(c) + " — ",
    );
  for (const [en, persian] of Object.entries(translations))
    s = s.replace(en, persian);
  return s;
}
