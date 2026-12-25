// Flipside core: what a credit card pays you, and what you pay it. No page code in here.
// Every result comes with "steps": the arithmetic in plain words, so the page can show the math.

export const CATEGORIES = { groceries: "Groceries", dining: "Eating out", gas: "Gas", other: "Everything else" };
const KEYS = Object.keys(CATEGORIES);

const cents = n => Math.round(n * 100) / 100 || 0; // || 0 turns -0 into 0
const sum = xs => cents(xs.reduce((a, b) => a + b, 0));
export const usd = n => (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

// card  = { name, fee, perks, balance, apr, pay, rates: { groceries: 3, ... } }   rates and apr are percents
// spend = { groceries: { monthly: 250, card: 0 }, ... }                           card = which card you use now

const yearly = (spend, k, rate) => cents(spend[k].monthly * 12 * rate / 100);

// ---------- Interest ----------

// Goes month by month: add interest, then take off the payment. We assume new purchases are paid in full.
// Stops when the balance is gone or after maxMonths.
export function runBalance({ balance, apr, pay }, maxMonths) {
  const path = [cents(balance)];
  let left = cents(balance), interest = 0;
  while (left > 0 && path.length <= maxMonths) {
    const charge = cents(left * apr / 100 / 12);
    interest = cents(interest + charge);
    left = cents(left + charge - Math.min(pay, left + charge));
    path.push(left);
  }
  return { interest, left, path, months: path.length - 1 };
}

const FOREVER = 600; // 50 years
export function payoff(card) {
  const run = runBalance(card, FOREVER);
  return run.left > 0 ? { ...run, months: null } : run;
}

// ---------- One year, both sides of the card ----------

export function year({ cards, spend }) {
  const each = cards.map((card, i) => {
    const used = KEYS.filter(k => spend[k].card === i && spend[k].monthly > 0);
    const rewards = sum(used.map(k => yearly(spend, k, card.rates[k])));
    const { interest, left } = runBalance(card, 12);
    const first = cents(card.balance * card.apr / 100 / 12);
    return {
      name: card.name, rewards, perks: card.perks, fee: card.fee, interest, net: cents(rewards + card.perks - card.fee - interest),
      gives: [
        ...used.map(k => `${CATEGORIES[k]}: ${usd(spend[k].monthly)} × 12 months × ${card.rates[k]}% = ${usd(yearly(spend, k, card.rates[k]))}`),
        ...(card.perks ? [`Perks you used: ${usd(card.perks)}`] : []),
      ],
      takes: [
        ...(card.fee ? [`Yearly fee: ${usd(card.fee)}`] : []),
        ...(interest ? [`First month of interest: ${usd(card.balance)} × ${card.apr}% ÷ 12 = ${usd(first)}`,
          `Repeat for 12 months, paying ${usd(card.pay)} each month: ${usd(interest)} of interest, ${usd(left)} still owed`] : []),
      ],
    };
  });
  const paidYou = sum(each.map(c => c.rewards + c.perks)), youPaid = sum(each.map(c => c.fee + c.interest));
  return { each, paidYou, youPaid, net: cents(paidYou - youPaid) };
}

// ---------- The right card ----------

// Best rate wins, but never a card that carries a balance. Ties go to the card you already use.
// Returns null when every card carries a balance.
export function bestCard({ cards, spend }, k) {
  const free = cards.map((_, i) => i).filter(i => cards[i].balance <= 0);
  if (!free.length) return null;
  const top = Math.max(...free.map(i => cards[i].rates[k]));
  const tied = free.filter(i => cards[i].rates[k] === top);
  return tied.includes(spend[k].card) ? spend[k].card : tied[0];
}

// The most rewards a wallet can earn in a year, following bestCard.
const bestRewards = w => sum(KEYS.map(k => { const b = bestCard(w, k); return b === null ? 0 : yearly(w.spend, k, w.cards[b].rates[k]); }));

export function switches(w) {
  return KEYS.filter(k => w.spend[k].monthly > 0).map(k => ({ k, from: w.spend[k].card, to: bestCard(w, k) }))
    .filter(m => m.to !== null && m.to !== m.from)
    .map(m => ({ ...m, gain: cents(yearly(w.spend, m.k, w.cards[m.to].rates[m.k]) - yearly(w.spend, m.k, w.cards[m.from].rates[m.k])) }));
}

// What a card adds over your other cards in a year, compared with its fee.
export function feeCheck(w, i) {
  const card = w.cards[i];
  const others = { ...w, cards: w.cards.filter((_, j) => j !== i) };
  const withIt = bestRewards(w), without = others.cards.length ? bestRewards({ ...others, spend: Object.fromEntries(KEYS.map(k => [k, { ...w.spend[k], card: -1 }])) }) : 0;
  const adds = cents(withIt - without + card.perks);
  return { fee: card.fee, adds, worth: adds >= card.fee, steps: [
    `Best rewards with this card in your wallet: ${usd(withIt)} a year`,
    `Best rewards without it: ${usd(without)} a year`,
    ...(card.perks ? [`Perks you used: ${usd(card.perks)}`] : []),
    `So it adds ${usd(adds)}, and the fee is ${usd(card.fee)}`,
  ] };
}

// ---------- What to fix first ----------

const list = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

// Biggest first. Fixing one can change another, so these are not meant to be added up.
export function leaks(w) {
  const { each } = year(w), out = [];
  w.cards.forEach((c, i) => {
    if (each[i].interest > 0) {
      const p = payoff(c);
      out.push({ kind: "interest", card: i, amount: each[i].interest, title: `Interest on ${c.name}`,
        fix: p.months === null ? `At ${usd(c.pay)} a month, this never gets paid off. Pay more than the interest first.`
          : `At ${usd(c.pay)} a month it takes ${p.months} month${p.months === 1 ? "" : "s"} to clear. Paying more ends it sooner.`,
        steps: each[i].takes.filter(t => !t.startsWith("Yearly fee")) });
    }
    if (c.fee > 0) {
      const f = feeCheck(w, i);
      if (!f.worth) out.push({ kind: "fee", card: i, amount: cents(c.fee - f.adds), title: `The fee on ${c.name}`,
        fix: `It adds ${usd(f.adds)} but costs ${usd(c.fee)}. Ask the bank to switch you to a version with no fee.`, steps: f.steps });
    }
  });
  const moves = switches(w), gain = sum(moves.map(m => m.gain));
  if (gain > 0) out.push({ kind: "switch", amount: gain, title: "Using the wrong card",
    fix: [...new Set(moves.map(m => m.to))].map(to => `Use ${w.cards[to].name} for ${list(moves.filter(m => m.to === to).map(m => CATEGORIES[m.k].toLowerCase()))}.`).join(" "),
    steps: moves.map(m => `${CATEGORIES[m.k]}: ${usd(w.spend[m.k].monthly * 12)} a year at ${w.cards[m.to].rates[m.k]}% instead of ${w.cards[m.from].rates[m.k]}% = ${m.gain < 0 ? "" : "+"}${usd(m.gain)}`)
      .concat(moves.some(m => m.gain < 0) ? ["Some of these earn less. We still move them, because the old card carries a balance."] : []) });
  return out.sort((a, b) => b.amount - a.amount);
}

// One purchase at the register, every card ranked.
export function register(w, k, amount) {
  const pick = bestCard(w, k);
  const ranked = w.cards.map((c, i) => ({ i, name: c.name, rate: c.rates[k], earns: cents(amount * c.rates[k] / 100), blocked: c.balance > 0 }))
    .sort((a, b) => (b.i === pick) - (a.i === pick) || a.blocked - b.blocked || b.earns - a.earns);
  return { pick, ranked };
}

// ---------- Made-up people and made-up cards ----------

const card = (name, rates, more = {}) => ({ name, fee: 0, perks: 0, balance: 0, apr: 24, pay: 0,
  rates: { groceries: rates[0], dining: rates[1], gas: rates[2], other: rates[3] }, ...more });
const spend = (...rows) => Object.fromEntries(KEYS.map((k, i) => [k, { monthly: rows[i][0], card: rows[i][1] }]));

export const PEOPLE = [
  { name: "Nia, 21", about: "Two cards and a balance",
    cards: [card("Starter card", [1.5, 1.5, 1.5, 1.5], { balance: 1900, apr: 26, pay: 80 }), card("Food card", [3, 3, 1, 1], { fee: 95 })],
    spend: spend([240, 0], [160, 1], [60, 0], [350, 0]) },
  { name: "Dev, 19", about: "One student card, paid in full",
    cards: [card("Student card", [1, 2, 1, 1])],
    spend: spend([120, 0], [140, 0], [40, 0], [200, 0]) },
  { name: "Theo, 23", about: "No debt, wrong card",
    cards: [card("Travel card", [1, 2, 1, 1], { fee: 95, perks: 50 }), card("Cash card", [2, 2, 2, 2])],
    spend: spend([300, 0], [220, 0], [110, 0], [600, 0]) },
];
