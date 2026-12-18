/* Calendar maths for demo policies: due dates from the start date and payment frequency. No premium is computed here. */
const STEP: Record<string, number> = { monthly: 1, quarterly: 3, half_yearly: 6, annual: 12 };
export const graceDays = (mode: string) => (mode === "monthly" ? 15 : 30);
export const addMonths = (d: Date, m: number) => { const x = new Date(d); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + m); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export type Due = { date: string; graceEnds: string; status: "paid" | "upcoming" | "grace" | "lapsed" };
export function schedule(policy: any, now = new Date(), count = 6): Due[] {
  const plan = policy.plan;
  if (plan.option === "single" || !STEP[plan.mode]) return [];
  const step = STEP[plan.mode];
  const total = Math.round(((plan.premium_paying_term || plan.policy_term) * 12) / step); // instalments over the paying term; the first was paid at purchase
  const start = new Date(policy.start + "T00:00:00");
  const all: Due[] = [];
  for (let k = 1; k < total; k++) {
    const due = addMonths(start, k * step), ge = addDays(due, graceDays(plan.mode));
    const d = iso(due);
    all.push({ date: d, graceEnds: iso(ge), status: policy.paid.includes(d) ? "paid" : now < due ? "upcoming" : now <= ge ? "grace" : "lapsed" });
  }
  const first = all.findIndex((x) => x.status !== "paid");
  const from = first < 0 ? Math.max(all.length - count, 0) : Math.max(first - 1, 0); // show the last paid one for context
  return all.slice(from, from + count);
}
export const nextDue = (policy: any, now = new Date()) => schedule(policy, now, 24).find((d) => d.status !== "paid") || null;
