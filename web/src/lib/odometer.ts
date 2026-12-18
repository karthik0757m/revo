// Each digit is a 0–9(0) strip that rolls. Lower digits spin through; a higher digit only moves while the
// digits below it carry over (9 → 0), like a mechanical counter.
export function odoDigits(v: number, places: number) {
  const out: number[] = [];
  for (let k = 0; k < places; k++) {
    const p = 10 ** k, base = Math.floor(v / p) % 10;
    const lower = v % p; // value of the digits below this one
    out.push(k === 0 ? v % 10 : base + Math.max(0, lower - (p - 1))); // carry fraction during the last unit
  }
  return out.reverse(); // most significant first
}
