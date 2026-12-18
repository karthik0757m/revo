import { describe, it, expect } from "vitest";
import { odoDigits } from "./odometer";
import { planSlug } from "./plans";
import products from "../../../data/products.json";

describe("odometer", () => {
  it("shows plain digits at rest", () => expect(odoDigits(1077, 4)).toEqual([1, 0, 7, 7]));
  it("carries a higher digit only during the last unit below it", () => {
    const d = odoDigits(1099.5, 4);
    expect(d[3]).toBeCloseTo(9.5); expect(d[2]).toBeCloseTo(9.5); expect(d[1]).toBeCloseTo(0.5); expect(d[0]).toBe(1);
  });
  it("leaves a higher digit still mid-way through lower digits", () => expect(odoDigits(1050, 4)[1]).toBe(0));
});
describe("plan slugs", () => {
  it("gives every plan a unique slug", () => {
    const slugs = (products as any[]).map(planSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toContain("kesaro-term");
  });
});

import { schedule, iso } from "./renewals";
describe("renewals", () => {
  const policy = { start: "2026-12-18", paid: [] as string[], plan: { option: "regular", mode: "monthly", policy_term: 28, premium_paying_term: 28 } };
  it("keeps local dates", () => expect(iso(new Date(2026, 11, 18))).toBe("2026-12-18"));
  it("puts the next monthly premium one month after the start, with 15 days' grace", () => {
    const [d] = schedule(policy, new Date(2026, 11, 20));
    expect(d).toEqual({ date: "2027-01-18", graceEnds: "2027-02-02", status: "upcoming" });
  });
  it("gives 30 days' grace to yearly payers and none to single pay", () => {
    expect(schedule({ ...policy, plan: { ...policy.plan, mode: "annual" } }, new Date(2026, 11, 20))[0]).toMatchObject({ date: "2027-12-18", graceEnds: "2028-01-17" });
    expect(schedule({ ...policy, plan: { ...policy.plan, option: "single" } })).toEqual([]);
  });
  it("marks a missed premium as in grace, then lapsed", () => {
    expect(schedule(policy, new Date(2027, 0, 25))[0].status).toBe("grace");
    expect(schedule(policy, new Date(2027, 1, 5))[0].status).toBe("lapsed");
  });
});
