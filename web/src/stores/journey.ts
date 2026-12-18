import { create } from "zustand";
import { api, short } from "../lib/format";
import { prodById } from "./data";

export const BLANK = () => ({
  profile_id: "CUSTOM", full_name: "You", age: 30, gender: "male", residency_status: "resident", employment_type: "salaried_private",
  annual_income_inr: 1200000, expected_income_growth_pct: 6, monthly_household_expenses_inr: 40000,
  dependents: { spouse: null, children: [], parents: [] }, liabilities: [],
  existing_life_cover: { employer_group_inr: 0, individual_inr: 0 },
  savings_and_investments: { liquid_savings_inr: 0, market_investments_inr: 0, retirement_savings_inr: 0 },
  goals: [], health: { smoker_status: "non_smoker", bmi: null, conditions: [] },
  preferences: { risk_appetite: "medium", monthly_premium_budget_inr: 2000, preferred_policy_term_years: null, preferred_language: "English" },
} as any);

export type Journey = {
  q: number; person: any; method: string; toggles: { count_employer: boolean; include_retirement: boolean }; overrides: Record<string, number>;
  needs: any; rec: any; sbx: any; quote: any; quoteErr: string | null; bandHit: any; compare: any[]; ulip: any; reached: number;
  advisors: any[]; advisorsFor: string | null; booking: any; v: number;
  bump: () => void; patch: (p: Partial<Journey>) => void;
  refreshNeeds: () => Promise<void>; loadRec: () => Promise<void>; requote: () => Promise<void>; loadProfile: (pid: string) => Promise<void>; reset: () => void;
};

const others = (s: Journey) => s.rec.basket.filter((b: any) => b.product_id !== s.sbx.product_id).map((b: any) => ({ product_id: b.product_id, sum_assured: b.sum_assured }));

// Band edges are where a cheaper per-₹1,000 rate starts (e.g. ₹50 L, ₹1 Cr). Landing on one is a "hit"
// when the cover just below the edge costs the same or more.
const bandEdges = (pid: string) => (prodById(pid)?.sa_band_factors || []).slice(1).map((x: any) => x.min_sa_inr);
const sameShape = (a: any, b: any) => a && a.product_id === b.product_id && a.policy_term === b.policy_term && a.option === b.option && a.mode === b.mode
  && JSON.stringify(a.riders.map((r: any) => [r.rider_id, r.sa])) === JSON.stringify(b.riders.map((r: any) => [r.rider_id, r.sa]));
async function bandHit(s: Journey, prev: any, q: any) {
  if (!bandEdges(q.product_id).includes(q.sum_assured)) return null;
  const step = prodById(q.product_id).sum_assured_step_inr;
  let below = sameShape(prev, q) && prev.sum_assured === q.sum_assured - step ? prev : null;
  if (!below) {
    const b = s.sbx;
    below = await api("/api/quote", { person: s.person, product_id: b.product_id, sum_assured: q.sum_assured - step,
      term: b.term, option: b.option, mode: b.mode, riders: b.riders, other_items: others(s) }).catch(() => null);
  }
  if (!below || below.total_instalment < q.total_instalment) return null;
  return { to: q.sum_assured, from: below.sum_assured, saving: below.total_instalment - q.total_instalment, mode: q.mode };
}

let quoteSeq = 0;
export const useJourney = create<Journey>((set, get) => ({
  q: 0, person: BLANK(), method: "net_needs", toggles: { count_employer: true, include_retirement: false }, overrides: {},
  needs: null, rec: null, sbx: null, quote: null, quoteErr: null, bandHit: null, compare: [], ulip: null, reached: 0,
  advisors: [], advisorsFor: null, booking: null, v: 0,
  bump: () => set((s) => ({ v: s.v + 1 })),
  patch: (p) => set(p as any),
  refreshNeeds: async () => {
    const s = get();
    const needs = await api("/api/calculate-needs", { person: s.person, method: s.method, assumptions: s.overrides, ...s.toggles });
    set({ needs, rec: null, sbx: null, quote: null, ulip: null });
  },
  loadRec: async () => {
    const s = get();
    const rec = await api("/api/recommend", { person: s.person, gap: s.needs.gap });
    const first = rec.basket.find((b: any) => b.product_type !== "ULIP") || rec.comparison?.[0];
    const sbx = first ? { product_id: first.product_id, sum_assured: first.sum_assured, term: first.policy_term, option: first.option, mode: "monthly", riders: [], budgetMode: false, budget: rec.budget } : null;
    set({ rec, sbx, quote: null });
    if (sbx) await get().requote();
  },
  requote: async () => {
    const seq = ++quoteSeq;
    const s = get(), b = s.sbx, prev = s.quote;
    try {
      const q = await api("/api/quote", { person: s.person, product_id: b.product_id, sum_assured: b.sum_assured, term: b.term, option: b.option, mode: b.mode,
        riders: b.riders, other_items: others(s), budget: b.budgetMode ? b.budget : null });
      if (seq !== quoteSeq) return; // a newer request is on its way
      if (b.budgetMode) b.sum_assured = q.sum_assured;
      const hit = await bandHit(get(), prev, q);
      if (seq !== quoteSeq) return;
      set({ quote: q, quoteErr: null, bandHit: hit, sbx: { ...b } });
    } catch (e: any) { if (seq === quoteSeq) set({ quoteErr: e.message, bandHit: null }); }
  },
  loadProfile: async (pid) => {
    const p = await api(`/api/profiles/${pid}`);
    p.liabilities ||= []; p.goals ||= []; p.dependents ||= { spouse: null, children: [], parents: [] };
    set({ person: JSON.parse(JSON.stringify(p)), overrides: {}, rec: null, sbx: null, quote: null, compare: [], booking: null, ulip: null });
    await get().refreshNeeds();
    set((s) => ({ reached: Math.max(s.reached, 2) }));
  },
  reset: () => set({ q: 0, person: BLANK(), overrides: {}, needs: null, rec: null, sbx: null, quote: null, compare: [], ulip: null, booking: null, reached: 0 }),
}));
export const firstName = (p: any) => p.full_name && p.full_name !== "You" ? p.full_name.split(" (")[0].split(" ")[0] : null;
export const planLabel = (b: any) => `${b.product_name}: ${short(b.sum_assured)}, ${b.policy_term} yrs`;
