/* Formatting and API helpers. No insurance maths here: every number comes from the API. */
export const inr = (n: number) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
export const short = (n: number) => {
  n = n || 0;
  if (n >= 1e7) return "₹" + +(n / 1e7).toFixed(2) + " Cr";
  if (n >= 1e5) return "₹" + +(n / 1e5).toFixed(1) + " L";
  return inr(n);
};
export const MODE_WORD: Record<string, string> = { monthly: "month", annual: "year", half_yearly: "half-year", quarterly: "quarter", single: "one-time" };
export const MODE_LABEL: Record<string, string> = { monthly: "Monthly", quarterly: "Quarterly", half_yearly: "Half-yearly", annual: "Yearly", single: "One-time" };
export const OPT = (o: string) => o === "regular" ? "Pay every year of the term" : o === "single" ? "Pay once" : `Pay for ${o.split("_")[1]} years`;
// dataset wording that refers to the data pack is trimmed for customers
export const tidy = (t: any) => String(t ?? "").replace(/;?\s*not modelled in this pack/gi, "").replace(/^In this pack, a/, "A");
export const riderName = (n: string) => String(n || "").replace(/^Saffron Life /, "");

export async function api(path: string, body?: any): Promise<any> {
  const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please check the values and try again.");
  return data;
}
export function debounce<T extends (...a: any[]) => void>(fn: T, ms = 250) {
  let t: any;
  return (...a: Parameters<T>) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const fmtDate = (d: Date | string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T00:00:00") : new Date(d)).toLocaleDateString("en-IN", o);

let toastTimer: any;
export function toast(msg: string) {
  const t = document.getElementById("toast"); if (!t) return;
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2600);
}
