import { create } from "zustand";
import { api, tidy } from "../lib/format";

type Data = { products: any; gloss: Record<string, string>; quick: any[]; advisors: any[]; ready: boolean; error: string | null; load: () => Promise<void> };
export const useData = create<Data>((set, get) => ({
  products: null, gloss: {}, quick: [], advisors: [], ready: false, error: null,
  load: async () => {
    if (get().ready) return;
    try {
      const [g, prof, p, a] = await Promise.all([api("/api/glossary"), api("/api/profiles"), api("/api/products"), api("/api/advisors")]);
      set({ gloss: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, tidy(v)])), quick: prof.quick_test || [], products: p,
        advisors: Array.isArray(a) ? a : a.advisors || [], ready: true });
    } catch (e: any) { set({ error: "Couldn't reach the server. Is it running?" }); }
  },
}));
export const prodById = (id: string) => useData.getState().products?.products.find((p: any) => p.product_id === id);
export const riderById = (id: string) => useData.getState().products?.riders.find((r: any) => r.rider_id === id);
export const EMPTY: any[] = [];
