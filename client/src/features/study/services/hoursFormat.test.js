import test from "node:test";
import assert from "node:assert/strict";
import { clampHours, formatHours } from "./hoursFormat.js";

test("hours are shown the way people say them", () => {
  assert.equal(formatHours(0), "Folga");
  assert.equal(formatHours(2), "2h");
  assert.equal(formatHours(2.5), "2h30");
  assert.equal(formatHours(0.5), "30min");
});

test("typed or stored values are normalised to 30 minute steps within 0-12h", () => {
  assert.equal(clampHours("1,5"), 1.5);
  assert.equal(clampHours("2.4"), 2.5);
  assert.equal(clampHours(""), 0);
  assert.equal(clampHours(-3), 0);
  assert.equal(clampHours(99), 12);
  assert.equal(clampHours(undefined), 0);
});
