import { CATEGORIES, PEOPLE, usd, year, leaks, payoff, register } from "./core.js";
import { drawCard, artFor, makeStage } from "./stage.js";
import { dotNumber, svg } from "./art.js";
import { startMotion } from "./motion.js";

const $ = id => document.getElementById(id);
// Builds page elements from plain text only, so nothing a person types can run as code.
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const box = (cls, ...kids) => el("div", { className: cls }, ...kids);
const btn = (text, cls, go) => { const b = el("button", { type: "button", className: cls, textContent: text }); b.addEventListener("click", go); return b; };
const press = (box, n) => [...box.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
const months = n => `${n} month${n === 1 ? "" : "s"}`;
const KEYS = Object.keys(CATEGORIES), MAX_CARDS = 3;

// Big numbers with many digits are set smaller so they always fit.
const fit = (node, ...texts) => node.style.setProperty("--fit", Math.min(1, 7 / Math.max(...texts.map(t => t.length))));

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

let wallet, person = 0, plan = 0, planFor = null;   // plan = the monthly payment on the slider
const whose = () => person < 0 ? "Your" : `${PEOPLE[person].name.split(",")[0]}’s`;

// ---------- The first screen ----------
let over = false, landed = false;   // landed = the receipt has finished pouring
const stage = makeStage({ onTally: tally, onSeek: to => { if (to !== over) face(to); } });

function face(to) {
  over = to;
  landed = false;
  $("flip").classList.toggle("over", over);
  $("flipText").textContent = over ? "Flip it back" : "Flip the card";
  showNet();
}
$("flip").addEventListener("click", () => {
  face(!over);
  stage.play(!over);
  // On a small screen the card can be scrolled out of sight. Bring it back so you can see it turn.
  if ($("stage").querySelector(".holder").getBoundingClientRect().top < 0) $("start").scrollIntoView();
});
// The number holds until the card is edge-on, then runs from what they pay you to what you pay them.
// Screen readers get the final number straight away.
function tally(p, turned) {
  $("paidYou").hidden = turned;
  $("youPaid").hidden = !turned;
  $("say").textContent = turned ? "In a year, you pay your cards" : "In a year, your cards pay you";
  const b = $("youPaid").firstChild;
  if (!turned || !b) return;
  const { paidYou, youPaid } = year(wallet), now = paidYou + (youPaid - paidYou) * p;
  b.textContent = p < 1 ? "$" + now.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : usd(youPaid);
  if (p === 1 && over && !landed) { landed = true; showNet(); }
}
// The total stays hidden until the card is flipped, because that is the point.
const netMath = y => showMath(usd(Math.abs(y.net)), "The year, added up", [`Your cards pay you: ${usd(y.paidYou)}`, `You pay your cards: ${usd(y.youPaid)}`, `${usd(y.paidYou)} − ${usd(y.youPaid)} = ${usd(y.net)}`]);
function showNet() {
  const y = year(wallet);
  if (!over || !landed) return $("net").replaceChildren("");
  $("net").replaceChildren(`They pay you ${usd(y.paidYou)}, so you `, ...(y.net === 0 ? ["break even."] : ["end up ", netMath(y), y.net < 0 ? " behind." : " ahead."]));
}
function showCard() {
  const y = year(wallet);
  const paidMath = () => showMath(usd(y.paidYou), "What your cards pay you", y.each.flatMap(c => c.gives.map(s => `${c.name}. ${s}`)).concat(`Total: ${usd(y.paidYou)}`));
  const costMath = () => showMath(usd(y.youPaid), "What you pay your cards", y.each.flatMap(c => c.takes.map(s => `${c.name}. ${s}`)).concat(`Total: ${usd(y.youPaid)}`));
  fit($("paidYou").parentNode, usd(y.paidYou), usd(y.youPaid));
  $("paidYou").replaceChildren(paidMath());
  $("youPaid").replaceChildren(costMath());
  const costs = y.each.flatMap((c, i) => {
    const { balance, apr, pay, perks } = wallet.cards[i];
    return [c.interest ? [`Interest on ${c.name}`, usd(c.interest), `${usd(balance)} at ${apr}%, paying ${usd(pay)} a month`] : null,
      c.fee ? [`Yearly fee on ${c.name}`, usd(c.fee), perks ? `You used ${usd(perks)} of its perks` : "Charged once a year"] : null];
  }).filter(Boolean);
  if (!costs.length) costs.push(["Interest", "$0", "Nothing owed from month to month"], ["Yearly fees", "$0", wallet.cards.length > 1 ? "None of these cards has one" : "This card doesn’t have one"]);
  stage.draw(wallet, `${whose()} year`, costs, usd(y.youPaid),
    [["They pay you", usd(y.paidYou)], [y.net === 0 ? "You break even" : y.net < 0 ? "You end up behind by" : "You end up ahead by", y.net === 0 ? "" : usd(Math.abs(y.net))]]);
  showNet();
  showYear(y, costs, paidMath(), costMath());
}

// ---------- The year on one receipt ----------
function showYear(y, costs, paid, cost) {
  const row = (a, b, cls = "") => box("row " + cls, el("span", { textContent: a }), el("span", {}, b)), rule = () => box("rule");
  $("yearTitle").textContent = `${whose()} year, both sides`;
  // Two strips of paper cut to the same scale as the money.
  const top = Math.max(y.paidYou, y.youPaid) || 1;
  $("tapes").replaceChildren(...[["They pay you", y.paidYou, "gives"], ["You pay them", y.youPaid, "takes"]].map(([words, amount, cls]) => {
    const strip = box("strip " + cls);
    strip.style.setProperty("--size", amount / top);
    strip.hidden = amount === 0;
    return box("tape", el("p", {}, `${words} `, el("b", { textContent: usd(amount) })), strip);
  }));
  $("receipt").replaceChildren(
    el("p", { className: "date", textContent: `${whose()} cards, one year` }), rule(),
    el("h3", { textContent: "They pay you" }), ...y.each.map(c => row(c.name, usd(c.rewards + c.perks))), row("Total", paid, "sum"), rule(),
    el("h3", { textContent: "You pay them" }), ...costs.map(([a, b]) => row(a, b)), row("Total", cost, "sum"), rule(),
    el("p", { className: "end" }, y.net === 0 ? "You break even" : y.net < 0 ? "You end up behind by" : "You end up ahead by"),
    ...(y.net === 0 ? [] : [bigNet(y)]), bars());
}
// The final number in the printer's dots. You can press it, like every other number.
function bigNet(y) {
  const b = netMath(y);
  b.classList.add("dotted");
  b.replaceChildren(dotNumber(usd(Math.abs(y.net))));
  return b;
}
// Just the look of a barcode. It doesn't stand for anything, so the digits under it are zeros.
function bars() {
  const widths = "111" + "2131121412113112232111411231121321141211" + "111";
  let x = 0;
  const lines = [...widths].map((w, i) => {
    const end = i < 3 || i > widths.length - 4, r = i % 2 ? null : svg("rect", { x: x + .06, width: w - .12, height: end ? 46 : 40 });
    x += +w;
    return r;
  });
  return box("code", svg("svg", { class: "bars", viewBox: `0 0 ${x} 46`, preserveAspectRatio: "none", "aria-hidden": "true" }, ...lines.filter(Boolean)), el("span", { textContent: "0 00000 00000 0", ariaHidden: "true" }));
}

// ---------- What to fix first ----------
function showLeaks() {
  const found = leaks(wallet), pen = svg("svg", { class: "pen", viewBox: "0 0 400 140", preserveAspectRatio: "none", "aria-hidden": "true" },
    svg("path", { pathLength: 1, d: "M330 22C250 2 96 2 38 40C-14 78 26 128 176 133C318 137 398 104 390 62C384 24 270 8 150 17" }));
  $("leaks").replaceChildren(...(found.length ? found.map((l, i) => {
    const n = box("leak", el("p", { className: "cost" }, showMath(usd(l.amount), l.title, l.steps), i ? null : pen), box("", el("h3", { textContent: l.title }), el("p", { textContent: l.fix })));
    n.style.setProperty("--size", Math.max(.3, Math.sqrt(l.amount / found[0].amount)));   // bigger cost, bigger number
    fit(n, ...found.map(f => usd(f.amount)));
    return n;
  }).concat(found.length > 1 ? el("p", { className: "small", textContent: "Amounts are for one year. Fixing one can change another, so don’t add them up." }) : [])
    : [el("p", { className: "none", textContent: "Nothing to fix." }), el("p", { className: "why", textContent: "You’re not paying interest or a wasted fee, and you’re using your best card for everything. Keep paying in full." })]));
}

// ---------- Pay it off ----------
function showPay() {
  // Work on the balance with the highest interest rate, because each dollar saves the most there.
  const owing = wallet.cards.filter(c => c.balance > 0).sort((a, b) => b.apr - a.apr);
  if (!owing.length) return $("payBox").replaceChildren(el("p", { className: "none", textContent: "No balance, so there’s nothing to pay off." }), el("p", { className: "why", textContent: "That’s the best way to use a credit card." }));
  const c = owing[0], most = Math.max(c.pay + 200, Math.ceil(c.balance / 6));
  if (planFor !== c || plan < c.pay || plan > most) { planFor = c; plan = Math.min(most, c.pay + 50); }
  const slider = el("input", { type: "range", min: c.pay, max: most, step: 5, value: plan, id: "extra" });
  const out = el("output"), save = el("p", { className: "save" }), detail = el("p", { className: "detail" });
  const now = payoff(c), line = curtain(now, c);
  const draw = () => {
    const then = payoff({ ...c, pay: plan });
    out.textContent = usd(plan);
    slider.style.setProperty("--at", most > c.pay ? (plan - c.pay) / (most - c.pay) : 0);
    save.textContent = then.months === null ? "That still isn’t enough to cover the interest."
      : plan === c.pay ? `Done in ${months(now.months)}, with ${usd(now.interest)} of interest.`
      : now.months === null ? `Done in ${months(then.months)}. At ${usd(c.pay)} a month, you’d never finish.`
      : now.months === then.months ? `Still ${months(now.months)}, but you keep ${usd(Math.round((now.interest - then.interest) * 100) / 100)}.`
      : `Done ${months(now.months - then.months)} sooner, and you keep ${usd(Math.round((now.interest - then.interest) * 100) / 100)}.`;
    detail.replaceChildren(...(then.months === null ? [] : ["At ", usd(plan), " a month: ", months(then.months), " and ",
      showMath(usd(then.interest), `Interest at ${usd(plan)} a month`, [
        `Start: ${usd(c.balance)} at ${c.apr}%`,
        ...then.path.slice(1, 4).map((left, i) => `Month ${i + 1}: add ${usd(Math.round(then.path[i] * c.apr / 12) / 100)} interest, pay ${usd(Math.min(plan, Math.round((then.path[i] + then.path[i] * c.apr / 1200) * 100) / 100))}, ${usd(left)} left`),
        ...(then.months > 3 ? [`Keep going until month ${then.months}, when it reaches $0`] : []), `All the interest added up: ${usd(then.interest)}`]), " of interest."]));
    line.hang(then);
  };
  slider.addEventListener("input", () => { plan = +slider.value; draw(); });
  $("payBox").replaceChildren(
    box("dial", el("p", { textContent: owing.length > 1 ? `Start with ${c.name}. At ${c.apr}%, it charges the most.` : `${c.name}: ${usd(c.balance)} at ${c.apr}%.` }),
      el("label", { htmlFor: "extra" }, "Pay each month ", out), slider),
    box("result", save, detail), line.pic);
  draw();
}
// One strip of paper hangs for each month, as long as what you still owe. Pay more and the later months drop off.
function curtain(now, c) {
  const best = payoff({ ...c, pay: c.pay + 5 }).months, span = Math.min(72, now.months ?? best ?? 72);
  const top = Math.max(c.balance, ...now.path.slice(0, span + 1)), left = (run, m) => (run.path[m] ?? 0) / top;
  const strips = [], pic = box("curtain"), row = box("strips"), done = el("span", { className: "flag" });
  pic.setAttribute("role", "img");
  for (let m = 0; m < span; m++) {
    const old = box("before"), paper = box("month");
    old.style.transform = `translateY(${(left(now, m) - 1) * 100}%)`;
    paper.style.transitionDelay = `${m * 7}ms`;
    strips.push(paper);
    row.append(box("", old, paper));
  }
  row.style.setProperty("--gap", span > 40 ? "1px" : "3px");
  pic.append(el("span", { className: "owed", textContent: `${usd(c.balance)} owed today` }), row, done,
    el("p", { className: "key", textContent: `Each strip is one month, as long as what’s left to pay. Behind them, in green: ${usd(c.pay)} a month${now.months === null ? ", which never ends" : `, which takes ${months(now.months)}`}.` }));
  const hang = then => {
    strips.forEach((s, m) => {
      const v = left(then, m), gone = v <= 0;
      if (s.classList.contains("gone") && !gone) { s.style.transition = "none"; s.classList.remove("gone"); s.style.transform = "translateY(-100%)"; s.offsetWidth; s.style.transition = ""; }
      s.classList.toggle("gone", gone);
      s.style.transform = gone ? `translateY(140%) rotate(${m % 2 ? 9 : -7}deg)` : `translateY(${(v - 1) * 100}%)`;
    });
    const end = then.months === null ? span : Math.min(span, then.months);
    done.textContent = then.months === null ? "Never paid off" : `Paid off in ${months(then.months)}`;
    done.style.left = `${Math.min(end / span, 1) * 100}%`;
    done.classList.toggle("late", end / span > .5);
    pic.setAttribute("aria-label", `Balance over time. Paying ${usd(c.pay)} a month: ${now.months === null ? "never paid off" : months(now.months)}. Paying ${usd(plan)} a month: ${then.months === null ? "never paid off" : months(then.months)}.`);
  };
  return { pic, hang };
}

// ---------- At the register ----------
let kind = "dining";
$("kinds").append(...KEYS.map((k, i) => btn(CATEGORIES[k], "", () => { kind = k; press($("kinds"), i); showRegister(); })));
press($("kinds"), KEYS.indexOf(kind));
$("price").addEventListener("input", () => showRegister());
function fillWallet() { $("slots").replaceChildren(...wallet.cards.map((c, i) => box("slot", drawCard(c, i)))); }
function showRegister() {
  const price = num($("price")), { pick, ranked } = register(wallet, kind, price);
  // The right card rises out of the wallet. Cards with a balance stay down.
  [...$("slots").children].forEach((s, i) => { s.className = "slot " + (i === pick ? "up" : wallet.cards[i].balance > 0 ? "down" : ""); });
  $("ranked").replaceChildren(
    ...(pick === null ? [el("p", { className: "nope", textContent: "None of them yet. Every card has a balance, so use debit or cash until one is paid off." })] : []),
    ...ranked.map(c => box("rank" + (c.i === pick ? " win" : c.blocked ? " off" : ""),
      box("", el("b", { textContent: c.name }), c.blocked ? "Has a balance. Don’t add to it." : c.i === pick ? "Use this one" : `${c.rate}% back`),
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
// Each card you type in is drawn beside its fields. It shows its front while you fill in what it pays you,
// and turns over while you fill in what it costs.
const minis = [];
function drawMini(i) {
  const c = wallet.cards[i], y = year(wallet).each[i], shell = minis[i];
  const words = (label, amount) => { const n = box("told", el("span", { textContent: label }), el("b", { textContent: usd(amount) })); return n; };
  const made = drawCard(c, i, [words("Costs you a year", y.fee + y.interest)]);
  made.firstChild.append(words("Pays you a year", y.rewards + y.perks));
  shell.firstChild ? shell.firstChild.replaceChildren(...made.childNodes) : shell.append(made);
}
function drawForm() {
  minis.length = 0;
  $("cards").replaceChildren(...wallet.cards.map((c, i) => {
    const name = el("input", { type: "text", maxLength: 30, value: c.name });
    name.addEventListener("input", () => { c.name = name.value.trim() || `Card ${i + 1}`; drawSpend(); edited(); });
    const turn = (to, ...kids) => { const n = box("group", ...kids); n.addEventListener("focusin", () => minis[i].firstChild.classList.toggle("over", to)); return n; };
    const shell = box("mini");
    shell.setAttribute("aria-hidden", "true");
    minis.push(shell);
    const set = el("fieldset", { className: "one" }, shell,
      turn(false, el("label", { className: "wide" }, "Card name", name), field("Perks you used", "money", 5000, c.perks, v => { c.perks = v; }),
        el("h3", { textContent: "Cash back" }), ...KEYS.map(k => field(CATEGORIES[k], "percent", 20, c.rates[k], v => { c.rates[k] = v; }))),
      turn(true, field("Yearly fee", "money", 5000, c.fee, v => { c.fee = v; }),
        el("h3", { textContent: "Balance you carry" }),
        field("Balance", "money", 100000, c.balance, v => { c.balance = v; }), field("Interest rate", "percent", 60, c.apr, v => { c.apr = v; }),
        field("You pay a month", "money", 100000, c.pay, v => { c.pay = v; })),
      wallet.cards.length > 1 ? btn(`Remove ${c.name}`, "remove", () => {
        wallet.cards.splice(i, 1);
        for (const k of KEYS) { const s = wallet.spend[k]; if (s.card === i) s.card = 0; else if (s.card > i) s.card--; }
        drawForm(); edited(); $("add").focus();
      }) : null);
    set.setAttribute("aria-label", `Card ${i + 1}`);
    return set;
  }));
  minis.forEach((_, i) => drawMini(i));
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
    return box("line", el("span", { textContent: CATEGORIES[k] }), el("span", { className: "money" }, amount), el("span", { textContent: "on" }), which);
  }));
}
$("add").addEventListener("click", () => {
  const used = wallet.cards.map(artFor);
  wallet.cards.push({ art: ["sun", "bay", "slope", "egg", "cherry"].find(a => !used.includes(a)), name: `Card ${wallet.cards.length + 1}`, fee: 0, perks: 0, balance: 0, apr: 24, pay: 0, rates: Object.fromEntries(KEYS.map(k => [k, 1])) });
  drawForm(); edited(); $("cards").lastChild.querySelector("input").focus();
});
$("form").addEventListener("submit", e => e.preventDefault());

function showAll() { showCard(); showLeaks(); showPay(); fillWallet(); showRegister(); minis.forEach((_, i) => drawMini(i)); }
// Once you change a number, it isn't their wallet any more.
function edited() { person = -1; press($("people"), -1); face(false); stage.reset(); showAll(); }

$("people").append(...PEOPLE.map((p, i) => {
  const b = btn("", "", () => load(i)), pic = drawCard(p.cards[0], 0);
  pic.setAttribute("aria-hidden", "true");
  b.append(pic, el("b", { textContent: p.name }), el("span", { textContent: p.about }));
  return b;
}));
function load(i) {
  person = i;
  wallet = structuredClone({ cards: PEOPLE[i].cards, spend: PEOPLE[i].spend });
  wallet.cards.forEach((c, n) => { c.art = artFor(c, n); });   // keeps its drawing if you rename it
  press($("people"), i);
  drawForm();
  face(false);
  stage.reset();
  showAll();
}
load(0);
startMotion();
