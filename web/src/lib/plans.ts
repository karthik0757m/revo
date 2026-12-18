export const PLAN_TYPES = [
  { key: "term", label: "Term plans", type: "Term Life", blurb: "Pure protection. The most cover for each rupee you pay.", icon: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" },
  { key: "whole", label: "Whole life", type: "Whole Life", blurb: "Cover to age 99 or 100, so your family receives a payout.", icon: "M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z" },
  { key: "savings", label: "Savings plans", type: "Endowment", blurb: "Life cover plus a lump sum when the plan matures.", icon: "M4 10h16v10H4zM8 10V6a4 4 0 0 1 8 0v4" },
  { key: "ulip", label: "ULIPs", type: "ULIP", blurb: "Life cover with money invested in funds you choose.", icon: "M4 18 9 12l4 3 7-9M15 6h5v5" },
  { key: "child", label: "Child plans", type: "child", blurb: "Your child's goal stays funded even if you're not there.", icon: "M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 20a5 5 0 0 1 10 0" },
];
export const planName = (p: any) => String(p.product_name || "").replace(/^Saffron /, "");
export const planSlug = (p: any) => planName(p).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
export const isChild = (p: any) => /child/i.test(p.variant || "");
export const ofType = (prods: any[], key?: string | null) => {
  const t = PLAN_TYPES.find((x) => x.key === key);
  if (!t) return prods;
  return t.type === "child" ? prods.filter(isChild) : prods.filter((p) => p.product_type === t.type && !isChild(p));
};
export const OPT_WORD = (o: string) => o === "regular" ? "Every year of the term" : o === "single" ? "Once" : `For ${o.split("_")[1]} years`;
export const typeLabel = (p: any) => isChild(p) ? "Child plan" : p.product_type;
