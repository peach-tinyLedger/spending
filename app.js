"use strict";
// Everything stays in this phone's storage. The page's security policy blocks it from sending data anywhere.
const KEY = "spending-v1", app = document.getElementById("app"), ask = document.getElementById("ask");
const LOOKS = [["grocer","cart","sage"],["takeout","cup","peach"],["lunch","fork","honey"],["meal","fork","honey"],["gas","pump","sky"],["uber","car","lilac"],["toll","road","sea"],["parking","park","sea"],
  ["toiletr","drop","sea"],["clean","drop","sea"],["shopping","bag","rose"],["gift","gift","rose"],["vape","cloud","lilac"],["steam","game","sky"],["game","game","sky"],["movie","film","honey"],["golf","golf","sage"],["car ","car","sky"]];
const COLOURS = ["rose","peach","honey","sage","sea","sky","lilac"];
let data = load(), draft = null;

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { me: d.me || "", partner: d.partner || "", cats: Array.isArray(d.cats) ? d.cats : [], list: Array.isArray(d.list) ? d.list : [] };
  } catch { return { me: "", partner: "", cats: [], list: [] }; }
}
function save(next) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); data = next; return true; } catch { return false; }
}
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k in e && !k.includes("-")) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.filter(k => k != null)); return e;
}
function icon(n) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use");
  s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#" + n); s.append(u); return s;
}
function look(name) {
  const n = name.toLowerCase() + " ", w = LOOKS.find(l => n.startsWith(l[0]) || n.includes(" " + l[0]));
  return w ? [w[1], w[2]] : ["tag", COLOURS[[...n].reduce((s, c) => s + c.codePointAt(0), 0) % 7]];
}
function badge(name) { const [i, c] = look(name); return el("span", { class: "badge " + c }, icon(i)); }
const money = c => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(c / 100);
const pad = n => String(n).padStart(2, "0");
const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clean = s => s.replace(/\s+/g, " ").trim();
const field = s => clean(s.replace(/\|/g, "/"));
function dayName(s) {
  const now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return s === dayOf(now) ? "Today" : s === dayOf(y) ? "Yesterday" : new Date(s + "T12:00").toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}
/** The chosen day with the current time, in the form the Mac app reads. */
function stamp(day) {
  const n = new Date(), [y, m, d] = day.split("-").map(Number), t = new Date(y, m - 1, d, n.getHours(), n.getMinutes(), n.getSeconds()), o = -t.getTimezoneOffset(), a = Math.abs(o);
  return `${dayOf(t)}T${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}${o < 0 ? "-" : "+"}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}
const line = p => [p.when, (p.cents / 100).toFixed(2), field(p.cat), field(p.paid), clean(p.note)].join(" | ");
const fileText = list => list.map(line).join("\n") + "\n";

function show(...kids) {
  app.replaceChildren(...kids); scrollTo(0, 0);
  const h = app.querySelector("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function dialog(title, text, choices) {
  ask.replaceChildren(el("div", {}, el("h2", { id: "ask-title" }, title), text ? el("p", { class: "dim" }, text) : null,
    ...choices.map(([t, cls, f]) => el("button", { class: cls, onclick: () => { ask.close(); if (f) f(); } }, t))));
  if (!ask.open) ask.showModal();
}
const bar = (back, step) => el("div", { class: "bar" }, el("button", { class: "link", onclick: back }, step === 1 ? "Cancel" : icon("back"), step === 1 ? "" : "Back"), el("span", {}, `${step} of 3`));

function home() {
  draft = null;
  const list = [...data.list].reverse(), total = list.reduce((s, p) => s + p.cents, 0);
  show(el("div", { class: "bar" }, el("h1", {}, "Spending"), el("button", { class: "link", "aria-label": "Settings", onclick: () => setup(true) }, icon("gear"))),
    el("button", { class: "main", onclick: () => { draft = { amount: "", cat: "", note: "", day: dayOf(new Date()), paid: data.me }; amount(); } }, icon("plus"), "Log spending"),
    ...(list.length ? [
      el("div", { class: "bar" }, el("h2", {}, "Waiting to send"), el("span", {}, `${list.length} for ${money(total)}`)),
      el("ul", { class: "list" }, ...list.map(p => el("li", {}, el("button", { class: "card row", onclick: () => remove(p) }, badge(p.cat),
        el("div", {}, el("b", {}, p.note || p.cat), el("div", { class: "dim" }, `${p.note ? p.cat + ", " : ""}${dayName(p.when.slice(0, 10))}${p.paid !== data.me ? `, ${p.paid} paid` : ""}`)), el("span", { class: "n" }, money(p.cents)))))),
      el("div", { class: "foot" }, el("button", { class: "main", onclick: send }, icon("mac"), "Send to Mac"))
    ] : [el("div", { class: "card empty" }, el("span", { class: "badge peach" }, icon("bag")), el("p", { class: "dim" }, "Nothing waiting. Purchases you log stay on this phone until you send them to your Mac."))]));
}
function remove(p) {
  dialog(`${money(p.cents)} for ${p.cat}`, [p.note, dayName(p.when.slice(0, 10)), `${p.paid} paid`].filter(Boolean).join(", "), [
    ["Delete purchase", "soft", () => { if (save({ ...data, list: data.list.filter(x => x.id !== p.id) })) home(); }], ["Keep it", "main", null]]);
}
function amount() {
  const out = el("div", { class: "amount", "aria-live": "polite" }), next = el("button", { class: "main", onclick: () => category() }, "Next");
  const draw = () => { out.textContent = "$" + (draft.amount || "0"); out.classList.toggle("none", !draft.amount); next.disabled = !(Number(draft.amount) > 0); };
  const press = k => {
    let a = draft.amount;
    if (k === "del") a = a.slice(0, -1); else if (k === ".") a = a.includes(".") ? a : (a || "0") + "."; else a = a === "0" ? k : a + k;
    if (/^\d{0,6}(\.\d{0,2})?$/.test(a)) draft.amount = a; draw();
  };
  const keys = ["1","2","3","4","5","6","7","8","9",".","0","del"].map(k => el("button", { "aria-label": k === "del" ? "Delete digit" : k === "." ? "Decimal point" : k, onclick: () => press(k) }, k === "del" ? icon("del") : k));
  show(bar(home, 1), el("h1", {}, "How much was it?"), out, el("div", { class: "keys" }, ...keys), el("div", { class: "foot" }, next)); draw();
  app.onkeydown = e => { if (!draft || !out.isConnected || e.metaKey || e.ctrlKey) return; if (/^[\d.]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("del"); };
}
function category() {
  show(bar(amount, 2), el("h1", {}, "What kind?"),
    el("div", { class: "grid" }, ...data.cats.map(c => el("button", { class: "pick", "aria-pressed": String(draft.cat === c), onclick: () => { draft.cat = c; details(); } }, badge(c), el("b", {}, c)))));
}
function details() {
  const err = el("p", { class: "err", role: "alert" }), note = el("input", { value: draft.note, maxLength: 80, placeholder: "Optional, like weekly shop", autocomplete: "off", enterKeyHint: "done", oninput: () => { draft.note = note.value; }, onkeydown: e => { if (e.key === "Enter") note.blur(); } });
  const day = el("input", { type: "date", value: draft.day, max: dayOf(new Date()), oninput: () => { draft.day = day.value; } });
  const pay = [data.me, data.partner].filter(Boolean).map(n => el("button", { "aria-pressed": String(draft.paid === n), onclick: e => { draft.paid = n; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); } }, n));
  const done = () => {
    if (!/^\d{4}-\d\d-\d\d$/.test(draft.day) || draft.day > dayOf(new Date())) { err.textContent = "Choose a date that isn't in the future."; return; }
    const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), when: stamp(draft.day), cents: Math.round(Number(draft.amount) * 100), cat: draft.cat, paid: draft.paid, note: clean(draft.note) };
    if (save({ ...data, list: [...data.list, p] })) home(); else err.textContent = "This phone couldn't save it. Free up some storage and try again.";
  };
  show(bar(category, 3), el("h1", {}, "Any details?"),
    el("div", { class: "card row" }, badge(draft.cat), el("div", {}, el("b", {}, draft.cat)), el("span", { class: "n" }, money(Math.round(Number(draft.amount) * 100)))),
    el("div", { class: "card" }, el("label", {}, el("span", { class: "dim" }, "What was it?"), note)),
    el("div", { class: "card" }, el("label", {}, el("span", { class: "dim" }, "When was it?"), day)),
    pay.length > 1 ? el("div", { class: "card", role: "group", "aria-label": "Who paid?" }, el("span", { class: "dim" }, "Who paid?"), el("div", { class: "pay" }, ...pay)) : "",
    el("div", { class: "foot" }, err, el("button", { class: "main", onclick: done }, "Save")));
}
async function send() {
  const sent = [...data.list], file = new File([fileText(sent)], "Spending.txt", { type: "text/plain" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== "AbortError") dialog("That didn't send", "Your purchases are still here. Try again.", [["OK", "main", null]]); return; }
  } else {
    const url = URL.createObjectURL(file), a = el("a", { href: url, download: "Spending.txt" }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  // Only purchases that were in this file are cleared, and only when the person says they arrived.
  const ids = new Set(sent.map(p => p.id));
  dialog("Did it arrive on your Mac?", "Look for them in the budget app on your Mac, or for Spending.txt in Downloads. Yes clears them from this phone.", [
    ["Not yet", "main", null], ["Yes, clear them", "soft", () => { if (save({ ...data, list: data.list.filter(p => !ids.has(p.id)) })) home(); }]]);
}
function setup(edit) {
  const err = el("p", { class: "err", role: "alert" }), me = el("input", { value: data.me, maxLength: 40, autocomplete: "off" }), partner = el("input", { value: data.partner, maxLength: 40, autocomplete: "off" });
  const cats = el("textarea", { value: data.cats.join("\n"), placeholder: "Groceries\nTakeout\nGas", autocomplete: "off", spellcheck: false });
  const done = () => {
    const list = [...new Set(cats.value.split("\n").map(field).filter(Boolean))];
    if (!clean(me.value)) { err.textContent = "Enter your name."; me.focus(); return; }
    if (field(me.value).toLowerCase() === field(partner.value).toLowerCase()) { err.textContent = "The two names need to be different."; partner.focus(); return; }
    if (!list.length) { err.textContent = "Add at least one category."; cats.focus(); return; }
    if (!save({ ...data, me: field(me.value), partner: field(partner.value), cats: list })) { err.textContent = "This phone couldn't save it. Private browsing may be on."; return; }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    home();
  };
  show(edit ? el("div", { class: "bar" }, el("button", { class: "link", onclick: home }, icon("back"), "Back")) : "", el("h1", {}, edit ? "Settings" : "Set up this phone"),
    el("p", { class: "dim" }, "This stays on your phone. Spell both names as they are in the Mac app's Settings."),
    el("div", { class: "card names" }, el("label", {}, "Your name", me), el("label", {}, "Your partner's name", partner)),
    el("div", { class: "card" }, el("label", {}, "Categories, one per line", el("span", { class: "dim" }, "On your Mac, open Settings and click Copy category names, then paste here."), cats)),
    el("div", { class: "foot" }, err, el("button", { class: "main", onclick: done }, edit ? "Save" : "Get started")));
}
function install() {
  show(el("h1", {}, "Add this to your Home Screen"), el("p", { class: "dim" }, "It then opens like an app and works offline. Set it up from there, not here, because Safari keeps its own separate copy."),
    el("ol", { class: "card" }, ...["Tap the Share button in Safari.", "Choose Add to Home Screen, then Add.", "Open Spending from your Home Screen."].map(t => el("li", {}, t))));
}
const phone = /iPhone|iPad/.test(navigator.userAgent), installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
if (phone && !installed) install(); else if (!data.me || !data.cats.length) setup(false); else home();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
