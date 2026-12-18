// node tests/js/odometer.test.mjs — checks the odometer's carry behaviour in frontend/js/sandbox.js
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const src = readFileSync(new URL("../../frontend/js/sandbox.js", import.meta.url), "utf8");
const odoDigits = new Function(src.match(/function odoDigits[\s\S]*?\r?\n}\r?\n/)[0] + "return odoDigits;")();
assert.deepEqual(odoDigits(1077, 4), [1, 0, 7, 7]);               // at rest: plain digits
assert.deepEqual(odoDigits(1099.5, 4), [1, 0.5, 9.5, 9.5]);       // 1099→1100: tens and hundreds carry together
assert.deepEqual(odoDigits(1089.5, 4), [1, 0, 8.5, 9.5]);         // 1089→1090: only the tens carries
assert.deepEqual(odoDigits(1050.25, 4), [1, 0, 5, 0.25]);         // mid-number: higher digits hold still
console.log("odometer ok");
