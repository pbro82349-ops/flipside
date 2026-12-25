import { CATEGORIES, PEOPLE, usd, year, leaks, payoff, register } from "./core.js";

const $ = id => document.getElementById(id);
// Builds page elements from plain text only, so nothing a person types can run as code.
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const btn = (text, cls, go) => { const b = el("button", { type: "button", className: cls, textContent: text }); b.addEventListener("click", go); return b; };
const press = (box, n) => [...box.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
const months = n => `${n} month${n === 1 ? "" : "s"}`;
const KEYS = Object.keys(CATEGORIES), MAX_CARDS = 3;

// A number you can press to see how we got it.
const showMath = (text, title, steps) => {
  const b = btn(text, "num", () => {
    $("mathTitle").textContent = title;
    $("mathSteps").replaceChildren(...steps.map(s => el("li", { textContent: s })));
    $("math").showModal();
  });
  b.setAttribute("aria-label", `${text}. Show the math`);
  return b;
};

let wallet, plan = 0, planFor = null;   // plan = the monthly payment on the slider

// ---------- The card ----------
let over = false;
function turn(to) {
  over = to;
  $("card").classList.toggle("over", over);
  $("front").inert = over;
  $("back").inert = !over;
  $("flip").textContent = over ? "Flip it back" : "Flip the card";
  showNet();
}
$("flip").addEventListener("click", () => turn(!over));

// The total stays hidden until the card is flipped, because that is the point.
function showNet() {
  const y = year(wallet);
  if (!over) return $("net").replaceChildren("");
  const math = showMath(usd(Math.abs(y.net)), "Your year, added up", [`Your cards pay you: ${usd(y.paidYou)}`, `You pay your cards: ${usd(y.youPaid)}`, `${usd(y.paidYou)} − ${usd(y.youPaid)} = ${usd(y.net)}`]);
  $("net").className = "net " + (y.net < 0 ? "bad" : "good");
  $("net").replaceChildren(...(y.net === 0 ? ["You break even."] : y.net < 0 ? ["You end up ", math, " behind."] : ["You end up ", math, " ahead."]));
}
function showCard() {
  const y = year(wallet), row = (label, amount) => el("li", {}, el("span", { textContent: label }), amount);
  $("paidYou").replaceChildren(showMath(usd(y.paidYou), "What your cards pay you", y.each.flatMap(c => c.gives.map(s => `${c.name}. ${s}`)).concat(`Total: ${usd(y.paidYou)}`)));
  $("youPaid").replaceChildren(showMath(usd(y.youPaid), "What you pay your cards", y.each.flatMap(c => c.takes.map(s => `${c.name}. ${s}`)).concat(`Total: ${usd(y.youPaid)}`)));
  $("frontList").replaceChildren(...y.each.map(c => row(c.name, usd(c.rewards + c.perks))));
  const costs = y.each.flatMap(c => [c.interest ? row(`Interest on ${c.name}`, usd(c.interest)) : null, c.fee ? row(`Yearly fee on ${c.name}`, usd(c.fee)) : null]).filter(Boolean);
  $("backList").replaceChildren(...(costs.length ? costs : [row("No fees and no interest", "")]));
  showNet();
}

// ---------- What to fix first ----------
function showLeaks() {
  const found = leaks(wallet);
  $("leaks").replaceChildren(...(found.length ? found.map(l => el("div", { className: "leak" },
    el("p", { className: "cost" }, showMath(usd(l.amount), l.title, l.steps)),
    el("div", {}, el("h3", { textContent: l.title }), el("p", { textContent: l.fix })))).concat(
    found.length > 1 ? el("p", { className: "small", textContent: "Amounts are for one year. Fixing one can change another, so don’t add them up." }) : [])
    : [el("p", { className: "none", textContent: "Nothing to fix. You’re not paying interest or a wasted fee, and you’re using your best card for everything. Keep paying in full." })]));
}

// ---------- Pay it off ----------
const svg = (tag, attrs, ...kids) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  n.append(...kids);
  return n;
};
function showPay() {
  // Work on the balance with the highest interest rate, because each dollar saves the most there.
  const owing = wallet.cards.filter(c => c.balance > 0).sort((a, b) => b.apr - a.apr);
  if (!owing.length) return $("payBox").replaceChildren(el("p", { className: "none", textContent: "No balance, so there’s nothing to pay off. That’s the best way to use a credit card." }));
  const c = owing[0], most = Math.max(c.pay + 200, Math.ceil(c.balance / 6));
  if (planFor !== c || plan < c.pay || plan > most) { planFor = c; plan = Math.min(most, c.pay + 50); }
  const slider = el("input", { type: "range", min: c.pay, max: most, step: 5, value: plan, id: "extra" });
  const out = el("output"), save = el("p", { className: "save" }), detail = el("p", { className: "small" }), pic = el("div");
  const draw = () => {
    const now = payoff(c), then = payoff({ ...c, pay: plan });
    out.textContent = usd(plan);
    save.textContent = then.months === null ? "That still isn’t enough to cover the interest."
      : plan === c.pay ? `Done in ${months(now.months)}, with ${usd(now.interest)} of interest.`
      : now.months === null ? `Done in ${months(then.months)}. At ${usd(c.pay)} a month, you’d never finish.`
      : `Done ${months(now.months - then.months)} sooner, and you keep ${usd(Math.round((now.interest - then.interest) * 100) / 100)}.`;
    detail.replaceChildren(...(then.months === null ? [] : ["At ", usd(plan), " a month: ", months(then.months), " and ",
      showMath(usd(then.interest), `Interest at ${usd(plan)} a month`, [
        `Start: ${usd(c.balance)} at ${c.apr}%`,
        ...then.path.slice(1, 4).map((left, i) => `Month ${i + 1}: add ${usd(Math.round(then.path[i] * c.apr / 12) / 100)} interest, pay ${usd(Math.min(plan, Math.round((then.path[i] + then.path[i] * c.apr / 1200) * 100) / 100))}, ${usd(left)} left`),
        ...(then.months > 3 ? [`Keep going until month ${then.months}, when it reaches $0`] : []), `All the interest added up: ${usd(then.interest)}`]), " of interest."]));
    pic.replaceChildren(chart(now, then, c), el("p", { className: "small", textContent: `Dashed line: ${usd(c.pay)} a month. Solid line: ${usd(plan)} a month.` }));
  };
  slider.addEventListener("input", () => { plan = +slider.value; draw(); });
  $("payBox").replaceChildren(el("div", { className: "plan" },
    el("div", {}, el("p", { className: "pick", textContent: owing.length > 1 ? `Start with ${c.name}. At ${c.apr}%, it charges the most.` : `${c.name}: ${usd(c.balance)} at ${c.apr}%.` }),
      el("label", { className: "label", htmlFor: "extra" }, "Pay each month ", out), slider, save, detail), pic));
  draw();
}
function chart(now, then, c) {
  const span = Math.min(120, Math.max(now.months ?? 60, then.months ?? 60)), w = Math.min(600, $("payBox").clientWidth), h = 300, l = 8, r = w - 8, t = 34, b = h - 34;
  const top = Math.max(c.balance, now.path[Math.min(span, now.path.length - 1)]);
  const x = m => l + m / span * (r - l), y = v => b - v / top * (b - t);
  const line = (run, cls) => svg("polyline", { class: cls, points: run.path.slice(0, span + 1).map((v, m) => `${x(m)},${y(v)}`).join(" ") });
  const words = (px, py, s, anchor) => svg("text", { x: px, y: py, "text-anchor": anchor }, s);
  const pic = svg("svg", { viewBox: `0 0 ${w} ${h}`, width: "100%", role: "img",
    "aria-label": `Balance over time. Paying ${usd(c.pay)} a month: ${now.months === null ? "never paid off" : months(now.months)}. Paying ${usd(plan)} a month: ${then.months === null ? "never paid off" : months(then.months)}.` });
  pic.append(svg("line", { class: "axis", x1: l, y1: b, x2: r, y2: b }), line(now, "old"), line(then, "new"),
    words(l, 16, `${usd(c.balance)} owed today`, "start"), words(l, h - 10, "Now", "start"), words(r, h - 10, months(span), "end"));
  return pic;
}

// ---------- At the register ----------
let kind = "dining";
$("kinds").append(...KEYS.map((k, i) => btn(CATEGORIES[k], "", () => { kind = k; press($("kinds"), i); showRegister(); })));
press($("kinds"), KEYS.indexOf(kind));
$("price").addEventListener("input", () => showRegister());
function showRegister() {
  const price = num($("price")), { pick, ranked } = register(wallet, kind, price);
  $("ranked").replaceChildren(
    ...(pick === null ? [el("p", { className: "pick label", textContent: "None of them yet. Every card has a balance, so use debit or cash until one is paid off." })] : []),
    ...ranked.map(c => el("div", { className: "rank" + (c.i === pick ? " win" : c.blocked ? " off" : "") },
      el("div", {}, el("b", { textContent: c.name }), c.blocked ? "Has a balance. Don’t add to it." : c.i === pick ? "Use this one" : `${c.rate}% back`),
      c.blocked ? "" : el("span", { className: "earn" }, showMath(`+${usd(c.earns)}`, c.name, [`${usd(price)} × ${c.rate}% = ${usd(c.earns)}`])))));
}

// ---------- The form ----------
const num = input => { const n = Number(input.value); return Number.isFinite(n) && n > 0 ? Math.min(n, Number(input.max) || n) : 0; };
function field(label, kind, max, value, set) {
  const input = el("input", { type: "number", min: 0, max, step: kind === "percent" ? .1 : .01, value });
  input.inputMode = "decimal";
  input.addEventListener("input", () => { set(num(input)); edited(); });
  return el("label", {}, label, el("span", { className: kind }, input));
}
function drawForm() {
  $("cards").replaceChildren(...wallet.cards.map((c, i) => {
    const name = el("input", { type: "text", maxLength: 30, value: c.name });
    name.addEventListener("input", () => { c.name = name.value.trim() || `Card ${i + 1}`; drawSpend(); edited(); });
    const box = el("fieldset", { className: "one" },
      el("label", { className: "wide" }, "Card name", name),
      field("Yearly fee", "money", 5000, c.fee, v => { c.fee = v; }), field("Perks you used", "money", 5000, c.perks, v => { c.perks = v; }),
      el("h3", { textContent: "Balance you carry" }),
      field("Balance", "money", 100000, c.balance, v => { c.balance = v; }), field("Interest rate", "percent", 60, c.apr, v => { c.apr = v; }),
      field("You pay a month", "money", 100000, c.pay, v => { c.pay = v; }),
      el("h3", { textContent: "Cash back" }),
      ...KEYS.map(k => field(CATEGORIES[k], "percent", 20, c.rates[k], v => { c.rates[k] = v; })),
      wallet.cards.length > 1 ? btn(`Remove ${c.name}`, "", () => {
        wallet.cards.splice(i, 1);
        for (const k of KEYS) { const s = wallet.spend[k]; if (s.card === i) s.card = 0; else if (s.card > i) s.card--; }
        drawForm(); edited(); $("add").focus();
      }) : null);
    box.setAttribute("aria-label", `Card ${i + 1}`);
    return box;
  }));
  $("add").hidden = wallet.cards.length >= MAX_CARDS;
  drawSpend();
}
function drawSpend() {
  $("spend").replaceChildren(...KEYS.map(k => {
    const s = wallet.spend[k], amount = el("input", { type: "number", min: 0, max: 100000, step: .01, value: s.monthly });
    amount.inputMode = "decimal";
    amount.setAttribute("aria-label", `${CATEGORIES[k]}, a month`);
    amount.addEventListener("input", () => { s.monthly = num(amount); edited(); });
    const which = el("select", {}, ...wallet.cards.map((c, i) => el("option", { value: i, textContent: c.name })));
    which.setAttribute("aria-label", `Card for ${CATEGORIES[k]}`);
    which.value = s.card;
    which.addEventListener("change", () => { s.card = +which.value; edited(); });
    return el("div", { className: "line" }, el("span", { textContent: CATEGORIES[k] }), el("span", { className: "money" }, amount), which);
  }));
}
$("add").addEventListener("click", () => {
  wallet.cards.push({ name: `Card ${wallet.cards.length + 1}`, fee: 0, perks: 0, balance: 0, apr: 24, pay: 0, rates: Object.fromEntries(KEYS.map(k => [k, 1])) });
  drawForm(); edited(); $("cards").lastChild.querySelector("input").focus();
});
$("form").addEventListener("submit", e => e.preventDefault());

function showAll() { showCard(); showLeaks(); showPay(); showRegister(); }
function edited() { press($("people"), -1); showAll(); }   // once you change a number, it isn't their wallet any more

$("people").append(...PEOPLE.map((p, i) => {
  const b = btn(p.name, "", () => { load(i); turn(false); });
  b.append(el("span", { textContent: p.about }));
  return b;
}));
function load(i) {
  wallet = structuredClone({ cards: PEOPLE[i].cards, spend: PEOPLE[i].spend });
  press($("people"), i);
  drawForm();
  showAll();
}
load(0);
turn(false);
let width = innerWidth;
addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; showPay(); } });
