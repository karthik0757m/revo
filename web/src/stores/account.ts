import { create } from "zustand";
import { persist } from "zustand/middleware";

/* Demo account: everything lives in this browser only. No passwords, no payment details. */
export type SavedPlan = { id: string; savedAt: string; plan: any; person: any; source: string };
export type Policy = { id: string; number: string; start: string; plan: any; proposer: any; nominees: { name: string; relation: string; share: number }[]; paid: string[] };
type Account = {
  user: { name: string; email?: string } | null; savedPlans: SavedPlan[]; policies: Policy[]; bookings: any[]; profile: any;
  signIn: (u: { name: string; email?: string }) => void; signOut: () => void;
  savePlan: (plan: any, person: any, source?: string) => SavedPlan; removePlan: (id: string) => void;
  addPolicy: (p: Policy) => void; markPaid: (policyId: string, due: string) => void;
  addBooking: (b: any) => void; saveProfile: (p: any) => void;
};
const uid = (n = 6) => Array.from({ length: n }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
export const newId = uid;

export const useAccount = create<Account>()(persist((set, get) => ({
  user: null, savedPlans: [], policies: [], bookings: [], profile: null,
  signIn: (user) => set({ user }),
  signOut: () => set({ user: null, savedPlans: [], policies: [], bookings: [], profile: null }),
  savePlan: (plan, person, source = "journey") => {
    const existing = get().savedPlans.find((s) => JSON.stringify(s.plan) === JSON.stringify(plan));
    if (existing) return existing;
    const sp = { id: uid(8), savedAt: new Date().toISOString(), plan, person, source };
    set((s) => ({ savedPlans: [sp, ...s.savedPlans] }));
    return sp;
  },
  removePlan: (id) => set((s) => ({ savedPlans: s.savedPlans.filter((p) => p.id !== id) })),
  addPolicy: (p) => set((s) => ({ policies: [p, ...s.policies] })),
  markPaid: (policyId, due) => set((s) => ({ policies: s.policies.map((p) => p.id === policyId ? { ...p, paid: [...p.paid, due] } : p) })),
  addBooking: (b) => set((s) => ({ bookings: [b, ...s.bookings.filter((x) => x.booking_id !== b.booking_id)] })),
  saveProfile: (profile) => set({ profile }),
}), { name: "revo-account" }));
