import test from "node:test";
import assert from "node:assert/strict";
import { runBalance, payoff, year, bestCard, switches, feeCheck, leaks, register, PEOPLE } from "./core.js";
const rates = (g, d, s, o) => ({ groceries: g, dining: d, gas: s, other: o });
const make = (cards, spend = [[100, 0], [0, 0], [0, 0], [0, 0]]) => ({
  cards: cards.map((c, i) => ({ name: `Card ${i + 1}`, fee: 0, perks: 0, balance: 0, apr: 0, pay: 0, rates: rates(1, 1, 1, 1), ...c })),
  spend: Object.fromEntries(["groceries", "dining", "gas", "other"].map((k, i) => [k, { monthly: spend[i][0], card: spend[i][1] }])),
});

test("interest, worked by hand: $1,200 at 12%, paying $400", () => {
  // 1200 +12.00 -400 = 812.00, +8.12 -400 = 420.12, +4.20 -400 = 24.32, +0.24 -24.56 = 0
  const r = runBalance({ balance: 1200, apr: 12, pay: 400 }, 12);
  assert.deepEqual(r.path, [1200, 812, 420.12, 24.32, 0]);
  assert.equal(r.interest, 24.56);
  assert.equal(r.months, 4);
});
test("a payment smaller than the interest never clears it", () => {
  assert.equal(payoff({ balance: 1000, apr: 24, pay: 20 }).months, null);
  assert.equal(payoff({ balance: 1000, apr: 24, pay: 0 }).months, null);
});
test("no balance means no interest and no months", () => {
  const r = payoff({ balance: 0, apr: 24, pay: 50 });
  assert.deepEqual([r.months, r.interest], [0, 0]);
});
test("0% interest is just division", () => assert.equal(payoff({ balance: 100, apr: 0, pay: 30 }).months, 4));
test("the year adds up: rewards + perks - fee - interest", () => {
  const y = year(make([{ fee: 95, perks: 20, balance: 1200, apr: 12, pay: 400, rates: rates(3, 1, 1, 1) }]));
  assert.equal(y.paidYou, 56);       // 100 x 12 x 3% = 36, plus 20
  assert.equal(y.youPaid, 119.56);   // 95 + 24.56
  assert.equal(y.net, -63.56);
});
test("best rate wins, but never a card with a balance", () => {
  const w = make([{ rates: rates(5, 1, 1, 1), balance: 10 }, { rates: rates(2, 1, 1, 1) }]);
  assert.equal(bestCard(w, "groceries"), 1);
});
test("when every card has a balance there is no right card", () => {
  const w = make([{ balance: 10 }, { balance: 5 }]);
  assert.equal(bestCard(w, "groceries"), null);
  assert.deepEqual(switches(w), []);
  assert.equal(register(w, "groceries", 50).pick, null);
});
test("a tie keeps the card you already use", () => assert.equal(bestCard(make([{}, {}], [[100, 1], [0, 0], [0, 0], [0, 0]]), "groceries"), 1));
test("switching cards: gain is the difference in rates", () => {
  const w = make([{}, { rates: rates(3, 1, 1, 1) }]);
  assert.deepEqual(switches(w), [{ k: "groceries", from: 0, to: 1, gain: 24 }]);   // 1200 x 2%
});
test("a fee is worth it only if the card adds that much over your others", () => {
  const w = f => make([{ rates: rates(1, 1, 1, 1) }, { fee: f, rates: rates(3, 1, 1, 1) }]);
  assert.equal(feeCheck(w(24), 1).adds, 24);
  assert.equal(feeCheck(w(24), 1).worth, true);
  assert.equal(feeCheck(w(25), 1).worth, false);
});
test("your only card: its rewards all count toward the fee", () => assert.equal(feeCheck(make([{ fee: 10 }]), 0).adds, 12));
test("leaks are sorted, biggest first", () => {
  for (const p of PEOPLE) { const a = leaks(p).map(l => l.amount); assert.deepEqual(a, [...a].sort((x, y) => y - x)); }
});
test("someone who pays in full with one free card has nothing to fix", () => assert.deepEqual(leaks(PEOPLE[1]), []));
test("the register puts the pick first and blocked cards last", () => {
  const w = make([{ rates: rates(5, 1, 1, 1), balance: 10 }, { rates: rates(1, 1, 1, 1) }, { rates: rates(2, 1, 1, 1) }]);
  const r = register(w, "groceries", 50);
  assert.deepEqual(r.ranked.map(c => c.i), [2, 1, 0]);
  assert.equal(r.ranked[0].earns, 1);
});
test("an empty wallet of spending doesn't break", () => assert.equal(year(make([{}], [[0, 0], [0, 0], [0, 0], [0, 0]])).net, 0));
test("tips for the same card are joined into one", () => {
  const tip = leaks(PEOPLE[2]).find(l => l.kind === "switch").fix;
  assert.equal(tip, "Use Cash card for groceries, gas and everything else.");
});
