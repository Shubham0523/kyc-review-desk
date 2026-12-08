/* KYC Review Desk. Everything runs in the browser; all data is synthetic. */
"use strict";

const STORE = "kyc-review-desk-v1";
const USERS = [
  { id: "maya", name: "Maya (Analyst)", role: "analyst" },
  { id: "omar", name: "Omar (Analyst)", role: "analyst" },
  { id: "lina", name: "Lina (Compliance)", role: "compliance" },
];
const STATUS_LABEL = {
  needs_review: "Needs review", in_review: "In review", info_requested: "Info requested",
  pending_approval: "Pending approval", escalated: "Escalated to MLRO", current: "Up to date", exited: "Relationship exited",
};
const DAY = 86400000;
const TODAY = new Date(new Date().toISOString().slice(0, 10));

const DEFAULT_MODEL = {
  weights: {
    pep: { label: "Politically exposed person", pts: 40 },
    jurisdiction: { label: "Nationality or residence on higher-risk list", pts: 25 },
    adverse: { label: "Adverse media hit", pts: 30 },
    sow_crypto: { label: "Source of wealth: crypto assets", pts: 20 },
    sow_business: { label: "Source of wealth: business sale / cash business", pts: 15 },
    sow_inherit: { label: "Source of wealth: inheritance", pts: 5 },
    remote: { label: "Onboarded without face-to-face meeting", pts: 10 },
    introducer: { label: "Introduced by a third party", pts: 10 },
    complex: { label: "Company with 3+ ownership layers", pts: 15 },
    structured: { label: "Holds structured products", pts: 5 },
    large: { label: "Assets over USD 10m", pts: 10 },
  },
  bands: { medium: 25, high: 50 },
  months: { High: 12, Medium: 24, Low: 36 },
  hrj: ["Norvania", "Kestrel Islands", "Varduna", "Ostrava Republic"],
};

/* ---------- synthetic data ---------- */
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (d, n) => iso(new Date(d).getTime() + n * DAY);
const addMonths = (d, m) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + m); return iso(x); };
const days = (a, b) => Math.round((new Date(a) - new Date(b)) / DAY);

function generate() {
  const r = rng(20261208);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const first = ["Layla", "Arjun", "Sofia", "Karim", "Elena", "Rohan", "Hana", "Marcus", "Noor", "Tariq", "Priya", "Lucas", "Amira", "Daniel", "Yasmin", "Viktor", "Mei", "Omari", "Clara", "Faris", "Ines", "Ravi", "Zara", "Henrik", "Salma", "Theo", "Aisha", "Kenji"];
  const last = ["Haddad", "Menon", "Albrecht", "Farouk", "Petrova", "Kapoor", "Sato", "Whitfield", "Rahimi", "Okafor", "Lindqvist", "Desai", "Moreau", "Nasser", "Brennan", "Iyer", "Varga", "Castell", "Qureshi", "Holm"];
  const corp = ["Halden Trading FZE", "Bluewater Holdings Ltd", "Saffron Ventures LLC", "Corvid Capital Ltd", "Meridian Family Holdings", "Tessellate Investments Ltd", "Arclight Shipping FZCO", "Olive Grove Partners Ltd"];
  const low = ["United Kingdom", "India", "United Arab Emirates", "Germany", "Canada", "Singapore", "France", "Australia"];
  const occ = ["Consultant", "Business owner", "Executive", "Doctor", "Engineer", "Investor", "Lawyer", "Retired"];
  const clients = [];
  for (let i = 0; i < 40; i++) {
    const corporate = i % 7 === 3;
    const nat = r() < 0.12 ? pick(DEFAULT_MODEL.hrj) : pick(low);
    const onboarded = addDays(TODAY, -Math.floor(400 + r() * 1600));
    // last review spread so some are overdue, some due soon, most current
    const lastReview = addDays(TODAY, -Math.floor(60 + r() * 720));
    const c = {
      id: "C-" + (1001 + i),
      name: corporate ? corp[(i / 7) | 0] : pick(first) + " " + pick(last),
      kind: corporate ? "Corporate" : "Individual",
      nationality: nat,
      residence: r() < 0.7 ? "United Arab Emirates" : pick(low),
      occupation: corporate ? "Holding company" : pick(occ),
      pep: !corporate && r() < 0.1,
      adverse: r() < 0.06,
      sanctions: "clear",
      sow: pick(["Salary", "Salary", "Business sale", "Inheritance", "Investments", "Crypto assets"]),
      channel: pick(["Face-to-face", "Face-to-face", "Remote", "Introducer"]),
      structured: r() < 0.3,
      aum: Math.round((0.5 + r() * r() * 25) * 10) / 10,
      layers: corporate ? 1 + Math.floor(r() * 4) : 0,
      onboarded, lastReview,
      approvedBand: null,
      status: null, owner: null, submittedBy: null, notes: [],
      docs: [],
    };
    const idExp = r() < 0.08 ? addDays(TODAY, -Math.floor(5 + r() * 120)) : r() < 0.1 ? addDays(TODAY, Math.floor(5 + r() * 55)) : addDays(TODAY, Math.floor(200 + r() * 1500));
    if (corporate) {
      c.docs.push({ type: "Trade licence", expiry: idExp, received: lastReview });
      c.docs.push({ type: "Register of beneficial owners", expiry: null, received: lastReview });
      c.docs.push({ type: "UBO passport", expiry: addDays(TODAY, Math.floor(100 + r() * 1500)), received: lastReview });
    } else {
      c.docs.push({ type: "Passport", expiry: idExp, received: lastReview });
      c.docs.push({ type: "Emirates ID", expiry: addDays(TODAY, Math.floor(-30 + r() * 900)), received: lastReview });
      c.docs.push({ type: "Proof of address", expiry: null, received: addDays(lastReview, -Math.floor(r() * 60)) });
      c.docs.push({ type: "Source of wealth evidence", expiry: null, received: lastReview });
    }
    clients.push(c);
  }
  clients[2].sanctions = "possible"; clients[2].sanctionsNote = "84% name match to a synthetic watchlist entry";
  clients[17].sanctions = "possible"; clients[17].sanctionsNote = "79% name match to a synthetic watchlist entry";
  clients[5].pep = true; clients[5].occupation = "Former deputy minister (fictional)";
  const model = JSON.parse(JSON.stringify(DEFAULT_MODEL));
  for (const c of clients) {
    c.approvedBand = score(c, model).band;
    // spread last reviews across each client's own review cycle, a few slightly past due
    const cycle = model.months[c.approvedBand] * 30.4;
    c.lastReview = addDays(TODAY, -Math.floor(20 + r() * cycle * 1.04));
    for (const d of c.docs) if (d.type !== "Proof of address" && d.received > c.lastReview) d.received = c.lastReview;
    if (r() < 0.08) c.approvedBand = c.approvedBand === "High" ? "Medium" : c.approvedBand === "Medium" ? "Low" : "Low";
  }
  // two files whose risk went up since the last approval (e.g. new information on file)
  clients.filter((c, i) => i > 3 && score(c, model).band !== "Low" && c.sanctions === "clear").slice(0, 2)
    .forEach((c) => { c.approvedBand = score(c, model).band === "High" ? "Medium" : "Low"; });
  return { clients, model, audit: [], user: "maya" };
}

/* ---------- risk + issues ---------- */
function score(c, m) {
  const w = m.weights, f = [];
  const add = (k) => f.push({ label: w[k].label, pts: Number(w[k].pts) });
  if (c.pep) add("pep");
  if (m.hrj.includes(c.nationality) || m.hrj.includes(c.residence)) add("jurisdiction");
  if (c.adverse) add("adverse");
  if (c.sow === "Crypto assets") add("sow_crypto");
  if (c.sow === "Business sale") add("sow_business");
  if (c.sow === "Inheritance") add("sow_inherit");
  if (c.channel === "Remote") add("remote");
  if (c.channel === "Introducer") add("introducer");
  if (c.layers >= 3) add("complex");
  if (c.structured) add("structured");
  if (c.aum > 10) add("large");
  const pts = f.reduce((s, x) => s + x.pts, 0);
  const band = pts >= m.bands.high ? "High" : pts >= m.bands.medium ? "Medium" : "Low";
  return { pts, band, factors: f };
}
const nextReview = (c, m) => addMonths(c.lastReview, Number(m.months[score(c, m).band]));

function issues(c, m) {
  const out = [], s = score(c, m), due = nextReview(c, m), d = days(due, TODAY);
  if (c.status === "exited") return out;
  if (c.sanctions === "possible") out.push({ code: "SANCTIONS", sev: "blocker", text: `Possible sanctions match (${c.sanctionsNote}). Escalate to the MLRO.` });
  for (const doc of c.docs) {
    if (!doc.expiry) continue;
    const left = days(doc.expiry, TODAY);
    if (left < 0) out.push({ code: "EXPIRED", sev: "blocker", text: `${doc.type} expired ${-left} days ago (${doc.expiry}).`, doc: doc.type });
    else if (left <= 60) out.push({ code: "EXPIRING", sev: "medium", text: `${doc.type} expires in ${left} days (${doc.expiry}).`, doc: doc.type });
  }
  const poa = c.docs.find((x) => x.type === "Proof of address");
  const reviewing = d <= 60 || s.band !== c.approvedBand || ["in_review", "info_requested"].includes(c.status);
  if (poa && reviewing && days(TODAY, poa.received) > 365) out.push({ code: "POA_OLD", sev: "medium", text: `Proof of address is ${days(TODAY, poa.received)} days old.`, doc: "Proof of address" });
  if (d < 0) out.push({ code: "OVERDUE", sev: "high", text: `Periodic review overdue by ${-d} days (was due ${due}).` });
  else if (d <= 60) out.push({ code: "DUE_SOON", sev: "medium", text: `Periodic review due in ${d} days (${due}).` });
  if (s.band !== c.approvedBand) out.push({ code: "RERATE", sev: "high", text: `Risk band is now ${s.band} (last approved: ${c.approvedBand}). Re-rating needs sign-off.` });
  if (c.pep) out.push({ code: "PEP", sev: "info", text: "PEP: enhanced due diligence and senior management sign-off apply." });
  return out;
}
const SEV_RANK = { blocker: 100, high: 30, medium: 10, info: 0 };
const priority = (c, m) => issues(c, m).reduce((s, i) => s + SEV_RANK[i.sev] + (i.code === "SANCTIONS" ? 150 : 0), 0) + (c.status === "pending_approval" ? 5 : 0);
const actionable = (c, m) => issues(c, m).some((i) => i.sev !== "info");
function statusOf(c, m) {
  if (c.status) return c.status;
  return actionable(c, m) ? "needs_review" : "current";
}

/* ---------- audit (hash chain) ---------- */
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const body = (e) => JSON.stringify([e.seq, e.ts, e.user, e.event, e.client, e.detail, e.prev]);
let chain = Promise.resolve();
function log(event, client, detail) {
  chain = chain.then(async () => {
    const prev = S.audit.length ? S.audit[S.audit.length - 1].hash : "GENESIS";
    const e = { seq: S.audit.length + 1, ts: new Date().toISOString(), user: S.user, event, client: client || "", detail: detail || "", prev };
    e.hash = await sha(body(e));
    S.audit.push(e); save();
    if (current === "audit") renderAudit();
  });
  return chain;
}
async function verify() {
  let prev = "GENESIS";
  for (const e of S.audit) {
    if (e.prev !== prev || (await sha(body(e))) !== e.hash) return { ok: false, at: e.seq };
    prev = e.hash;
  }
  return { ok: true, n: S.audit.length };
}

/* ---------- state ---------- */
let S = JSON.parse(localStorage.getItem(STORE) || "null");
let fresh = false;
if (!S) { S = generate(); fresh = true; }
const save = () => localStorage.setItem(STORE, JSON.stringify(S));
const me = () => USERS.find((u) => u.id === S.user);
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add("hidden"), 2600); }

/* ---------- queue ---------- */
let current = "queue", openId = null;
function renderKpis() {
  const m = S.model, cs = S.clients.filter((c) => c.status !== "exited");
  const count = (fn) => cs.filter(fn).length;
  const k = [
    ["Clients", cs.length, "", ""],
    ["Need action", count((c) => statusOf(c, m) !== "current"), "alert", "action"],
    ["Reviews overdue", count((c) => issues(c, m).some((i) => i.code === "OVERDUE")), "alert", "OVERDUE"],
    ["Expired IDs", count((c) => issues(c, m).some((i) => i.code === "EXPIRED")), "alert", "EXPIRED"],
    ["Possible sanctions", count((c) => c.sanctions === "possible"), "alert", "SANCTIONS"],
    ["High risk", count((c) => score(c, m).band === "High"), "", "High"],
    ["Pending approval", count((c) => c.status === "pending_approval"), "", "pending_approval"],
  ];
  $("#kpis").innerHTML = k.map(([l, v, cls, f]) => `<div class="kpi ${v && cls ? cls : ""}" data-f="${f}"><b>${v}</b><span>${l}</span></div>`).join("");
  document.querySelectorAll(".kpi").forEach((el) => el.onclick = () => {
    const f = el.dataset.f; $("#search").value = ""; $("#fband").value = ""; $("#fstatus").value = ""; $("#fissues").checked = !!f;
    kpiFilter = ["OVERDUE", "EXPIRED", "SANCTIONS"].includes(f) ? f : null;
    if (f === "High") $("#fband").value = "High";
    if (f === "pending_approval") $("#fstatus").value = "pending_approval";
    renderQueue();
  });
}
let kpiFilter = null;
function visible() {
  const m = S.model, q = $("#search").value.toLowerCase(), b = $("#fband").value, st = $("#fstatus").value, only = $("#fissues").checked;
  return S.clients.filter((c) => {
    if (q && !(c.name + c.id).toLowerCase().includes(q)) return false;
    if (b && score(c, m).band !== b) return false;
    if (st && statusOf(c, m) !== st) return false;
    if (only && ["current", "exited"].includes(statusOf(c, m))) return false;
    if (kpiFilter && !issues(c, m).some((i) => i.code === kpiFilter)) return false;
    return true;
  }).sort((a, b2) => priority(b2, m) - priority(a, m));
}
function renderQueue() {
  renderKpis();
  const m = S.model;
  $("#queue tbody").innerHTML = visible().map((c) => {
    const s = score(c, m), due = nextReview(c, m), d = days(due, TODAY), st = statusOf(c, m);
    const chips = issues(c, m).filter((i) => i.sev !== "info").map((i) => `<span class="chip ${i.sev}">${i.code.replace("_", " ").toLowerCase()}</span>`).join("");
    const owner = c.owner ? USERS.find((u) => u.id === c.owner).name.split(" ")[0] : "";
    return `<tr data-id="${c.id}"><td><b>${esc(c.name)}</b><div class="muted">${c.id}${c.pep ? " · PEP" : ""}</div></td><td>${c.kind}</td>
      <td><span class="pill ${s.band}">${s.band}</span> <span class="muted">${s.pts}</span></td>
      <td class="${d < 0 ? "overdue" : ""}">${due}</td><td>${chips || '<span class="muted">none</span>'}</td>
      <td><span class="status ${st}">${STATUS_LABEL[st]}</span></td><td>${owner}</td></tr>`;
  }).join("") || `<tr><td colspan="7" class="muted">No clients match these filters.</td></tr>`;
  document.querySelectorAll("#queue tbody tr[data-id]").forEach((tr) => tr.onclick = () => openClient(tr.dataset.id));
}

/* ---------- client detail + workflow ---------- */
function requestEmail(c) {
  const m = S.model, asks = new Set();
  for (const i of issues(c, m)) {
    if (i.code === "EXPIRED" || i.code === "EXPIRING") asks.add(`a copy of your valid ${i.doc.toLowerCase()}`);
    if (i.code === "POA_OLD") asks.add("a utility bill or tenancy contract dated within the last 3 months");
    if (i.code === "OVERDUE" || i.code === "DUE_SOON" || i.code === "RERATE") asks.add("confirmation that your occupation, address and source of wealth are unchanged (or details of any changes)");
  }
  const greet = c.kind === "Corporate" ? `Dear ${c.name} team` : `Dear ${c.name.split(" ")[0]}`;
  return `${greet},\n\nAs part of our regular review of client records, we need to bring your file up to date. Could you please send us:\n\n${[...asks].map((a) => "- " + a).join("\n")}\n\nYou can reply to this email with the documents attached. If anything has changed, just let us know and we'll take it from there.\n\nKind regards,\n${me().name.split(" ")[0]}\nClient Onboarding Team`;
}

function can(c) {
  const u = me(), st = statusOf(c, S.model), iss = issues(c, S.model);
  const blockedBySanctions = c.sanctions === "possible";
  const expired = iss.some((i) => i.code === "EXPIRED");
  const r = {};
  const ok = (v, why) => ({ ok: v, why: v ? "" : why });
  r.start = ok(st === "needs_review", "Only clients that need review can be started.");
  r.request = ok(st === "in_review" && c.owner === u.id, st === "in_review" ? "Only the reviewer who owns this case can request info." : "Start the review first.");
  r.reply = ok(st === "info_requested", "No request is outstanding.");
  r.submit = ok(st === "in_review" && c.owner === u.id && !blockedBySanctions && !expired,
    blockedBySanctions ? "A possible sanctions match must be escalated, not submitted." : expired ? "An expired document blocks submission. Request an updated copy." : st !== "in_review" ? "Start the review first." : "Only the case owner can submit.");
  r.escalate = ok(["in_review", "needs_review"].includes(st) && blockedBySanctions, "Escalation is for possible sanctions matches.");
  r.approve = ok(st === "pending_approval" && u.role === "compliance" && c.submittedBy !== u.id,
    st !== "pending_approval" ? "Nothing is waiting for approval." : u.role !== "compliance" ? "Only Compliance can approve (switch user at the top)." : "Four-eyes rule: you submitted this review, so someone else must approve it.");
  r.ret = ok(st === "pending_approval" && u.role === "compliance", "Only Compliance can return a submitted review.");
  r.clear = ok(st === "escalated" && u.role === "compliance", "Only Compliance can decide an escalation.");
  return r;
}

const ACTIONS = {
  async start(c) { c.status = "in_review"; c.owner = S.user; await log("review_started", c.id, `Risk ${score(c, S.model).band} (${score(c, S.model).pts} pts); ${issues(c, S.model).length} issue(s)`); },
  async request(c) { c.status = "info_requested"; c.lastEmail = $("#email")?.value || requestEmail(c); await log("info_requested", c.id, "Client email drafted and marked sent (demo: nothing is actually sent)"); },
  async reply(c) {
    const got = [];
    for (const d of c.docs) {
      if (d.expiry && days(d.expiry, TODAY) <= 60) { d.expiry = addMonths(TODAY, 60); d.received = iso(TODAY); got.push(d.type); }
      if (d.type === "Proof of address" && days(TODAY, d.received) > 365) { d.received = addDays(TODAY, -3); got.push(d.type); }
    }
    c.status = "in_review"; await log("client_replied", c.id, got.length ? "Received: " + got.join(", ") : "Client confirmed details unchanged");
  },
  async submit(c) { c.status = "pending_approval"; c.submittedBy = S.user; await log("submitted_for_approval", c.id, `Proposed band ${score(c, S.model).band}`); },
  async escalate(c) { c.status = "escalated"; c.owner = c.owner || S.user; await log("escalated_to_mlro", c.id, c.sanctionsNote); },
  async approve(c) {
    const s = score(c, S.model);
    c.lastReview = iso(TODAY); c.approvedBand = s.band; c.status = null; c.owner = null;
    const by = c.submittedBy; c.submittedBy = null;
    await log("review_approved", c.id, `Band ${s.band} approved; submitted by ${by}; next review ${nextReview(c, S.model)}`);
  },
  async ret(c) { c.status = "in_review"; c.submittedBy = null; await log("returned_to_analyst", c.id, "Returned for more work"); },
  async clear(c) { c.sanctions = "clear"; c.status = "in_review"; c.owner = S.user; await log("sanctions_cleared", c.id, "Reviewed as false positive (different date of birth and nationality)"); },
  async exit(c) { c.status = "exited"; await log("relationship_exited", c.id, "Compliance decided to exit the relationship"); },
};

function openClient(id) {
  openId = id; const c = S.clients.find((x) => x.id === id), m = S.model, s = score(c, m), st = statusOf(c, m), a = can(c);
  const iss = issues(c, m);
  const btn = (k, label, cls = "") => `<button data-act="${k}" class="${cls}" ${a[k] && !a[k].ok ? "disabled" : ""} title="${esc(a[k]?.why || "")}">${label}</button>`;
  const whys = Object.entries(a).filter(([, v]) => !v.ok).map(([, v]) => v.why);
  const events = S.audit.filter((e) => e.client === id).slice(-10).reverse();
  $("#detail").innerHTML = `
    <h2 style="margin:0 0 2px">${esc(c.name)}</h2>
    <div class="muted">${c.id} · ${c.kind} · <span class="pill ${s.band}">${s.band}</span> · <span class="status ${st}">${STATUS_LABEL[st]}</span>${c.owner ? " · owner " + USERS.find((u) => u.id === c.owner).name : ""}</div>
    <div class="card" style="margin-top:12px"><h3>What needs doing</h3>
      ${iss.length ? iss.map((i) => `<div><span class="chip ${i.sev}">${i.sev}</span> ${esc(i.text)}</div>`).join("") : '<div class="ok">Nothing outstanding.</div>'}</div>
    <div class="card"><h3>Actions <span class="muted" style="font-weight:400">as ${me().name}</span></h3>
      <div class="actions">${btn("start", "Start review")}${btn("request", "Request info")}${btn("reply", "Simulate client reply", "ghost")}${btn("submit", "Submit for approval")}${btn("escalate", "Escalate to MLRO", "danger")}</div>
      <div class="actions" style="margin-top:8px">${btn("approve", "Approve review")}${btn("ret", "Return to analyst", "ghost")}${btn("clear", "Clear as false positive", "ghost")}<button data-act="exit" class="danger" ${a.clear.ok ? "" : "disabled"} title="${esc(a.clear.why)}">Exit relationship</button></div>
      <div class="why">${st === "current" ? "This file is up to date." : whys.length ? "Hover a greyed-out button to see why it's blocked." : ""}</div>
      ${a.request.ok ? `<h3 style="margin-top:12px">Draft client email (edit before sending)</h3><textarea id="email">${esc(requestEmail(c))}</textarea><div class="row"><button class="ghost" id="copy">Copy email</button></div>` : ""}
      ${st === "info_requested" && c.lastEmail ? `<h3 style="margin-top:12px">Email sent to client (demo)</h3><textarea readonly>${esc(c.lastEmail)}</textarea>` : ""}
    </div>
    <div class="card"><h3>Risk score: ${s.pts} points → ${s.band}</h3>
      <table><tbody>${s.factors.map((f) => `<tr><td>${esc(f.label)}</td><td style="text-align:right">+${f.pts}</td></tr>`).join("") || '<tr><td class="muted">No risk factors</td><td></td></tr>'}
      <tr><td class="muted">Bands: Medium ≥ ${m.bands.medium}, High ≥ ${m.bands.high}. Review every ${m.months[s.band]} months.</td><td></td></tr></tbody></table></div>
    <div class="card"><h3>Profile</h3><div class="kv">
      <div>Nationality</div><div>${esc(c.nationality)}</div><div>Residence</div><div>${esc(c.residence)}</div>
      <div>Occupation</div><div>${esc(c.occupation)}</div><div>Source of wealth</div><div>${c.sow}</div>
      <div>Channel</div><div>${c.channel}</div><div>Assets</div><div>USD ${c.aum}m${c.structured ? " · structured products" : ""}</div>
      ${c.kind === "Corporate" ? `<div>Ownership layers</div><div>${c.layers}</div>` : ""}
      <div>Onboarded</div><div>${c.onboarded}</div><div>Last review</div><div>${c.lastReview}</div><div>Next review</div><div>${nextReview(c, m)}</div>
      <div>Screening</div><div>${c.sanctions === "possible" ? '<span class="bad">Possible match</span>' : "Clear"} · Adverse media: ${c.adverse ? '<span class="bad">hit</span>' : "none"}</div></div></div>
    <div class="card"><h3>Documents on file</h3><table><thead><tr><th>Document</th><th>Received</th><th>Expiry</th></tr></thead><tbody>
      ${c.docs.map((d) => { const l = d.expiry ? days(d.expiry, TODAY) : null; return `<tr><td>${d.type}</td><td>${d.received}</td><td class="${l !== null && l < 0 ? "overdue" : ""}">${d.expiry || "—"}</td></tr>`; }).join("")}</tbody></table></div>
    <div class="card timeline"><h3>History (from the audit log)</h3>${events.map((e) => `<div>${e.ts.slice(0, 16).replace("T", " ")} · ${e.user} · <b>${e.event}</b> · ${esc(e.detail)}</div>`).join("") || '<div class="muted">No actions yet.</div>'}</div>`;
  $("#drawer").classList.remove("hidden");
  document.querySelectorAll("#detail [data-act]").forEach((b) => b.onclick = async () => {
    const k = b.dataset.act; await ACTIONS[k](c); save(); renderQueue(); openClient(id);
    toast({ start: "Review started", request: "Info requested from client", reply: "Client documents received", submit: "Submitted for approval", escalate: "Escalated to MLRO", approve: "Review approved and logged", ret: "Returned to analyst", clear: "Cleared as false positive", exit: "Relationship exited" }[k]);
  });
  const cp = $("#copy"); if (cp) cp.onclick = () => { navigator.clipboard?.writeText($("#email").value); toast("Email copied"); };
}

/* ---------- model ---------- */
function renderModel() {
  const m = S.model;
  $("#weights").innerHTML = Object.entries(m.weights).map(([k, w]) => `<div class="field"><span>${w.label}</span><input type="number" data-w="${k}" value="${w.pts}"></div>`).join("");
  $("#bands").innerHTML = `<div class="field"><span>Medium from (points)</span><input type="number" id="bm" value="${m.bands.medium}"></div>
    <div class="field"><span>High from (points)</span><input type="number" id="bh" value="${m.bands.high}"></div>
    ${["High", "Medium", "Low"].map((b) => `<div class="field"><span>${b}: review every (months)</span><input type="number" data-mo="${b}" value="${m.months[b]}"></div>`).join("")}`;
  $("#hrj").value = m.hrj.join(", ");
}
$("#apply").onclick = async () => {
  const before = Object.fromEntries(S.clients.map((c) => [c.id, score(c, S.model).band]));
  const old = JSON.stringify(S.model);
  document.querySelectorAll("[data-w]").forEach((i) => S.model.weights[i.dataset.w].pts = Number(i.value) || 0);
  document.querySelectorAll("[data-mo]").forEach((i) => S.model.months[i.dataset.mo] = Math.max(1, Number(i.value) || 12));
  S.model.bands = { medium: Number($("#bm").value), high: Number($("#bh").value) };
  S.model.hrj = $("#hrj").value.split(",").map((x) => x.trim()).filter(Boolean);
  if (JSON.stringify(S.model) === old) { $("#applymsg").textContent = "No changes."; return; }
  const changed = S.clients.filter((c) => score(c, S.model).band !== before[c.id]);
  save(); await log("risk_model_changed", "", `${changed.length} client(s) changed band: ` + changed.slice(0, 8).map((c) => `${c.id} ${before[c.id]}→${score(c, S.model).band}`).join(", "));
  $("#applymsg").textContent = `${changed.length} client(s) changed risk band and are now flagged for re-rating.`;
  renderQueue();
};

/* ---------- audit tab ---------- */
function renderAudit() {
  $("#audit tbody").innerHTML = S.audit.slice().reverse().map((e) => `<tr data-seq="${e.seq}"><td>${e.seq}</td><td>${e.ts.slice(0, 19).replace("T", " ")}</td><td>${e.user}</td><td>${e.event}</td><td>${e.client}</td><td>${esc(e.detail)}</td><td class="mono">${e.hash.slice(0, 12)}…</td></tr>`).join("") || '<tr><td colspan="7" class="muted">No entries yet.</td></tr>';
}
$("#verify").onclick = async () => {
  const r = await verify();
  document.querySelectorAll("#audit tr.tampered").forEach((t) => t.classList.remove("tampered"));
  if (r.ok) $("#verifymsg").innerHTML = `<span class="ok">Chain intact: ${r.n} entries verified.</span>`;
  else { $("#verifymsg").innerHTML = `<span class="bad">Chain broken at entry #${r.at}: it was edited after being written.</span>`; document.querySelector(`#audit tr[data-seq="${r.at}"]`)?.classList.add("tampered"); }
};
$("#tamper").onclick = () => {
  const t = S.audit.find((e) => e.tampered);
  if (t) { t.detail = t.original; delete t.tampered; delete t.original; save(); renderAudit(); $("#tamper").textContent = "Simulate tampering"; $("#verifymsg").innerHTML = '<span class="muted">Edit undone. Press Verify chain.</span>'; return; }
  if (S.audit.length < 2) { toast("Take a few actions first"); return; }
  const e = S.audit[Math.floor(S.audit.length / 2)];
  e.original = e.detail; e.tampered = true;
  e.detail = e.detail + " (quietly edited)"; save(); renderAudit();
  $("#tamper").textContent = "Undo tampering";
  $("#verifymsg").innerHTML = `<span class="muted">Entry #${e.seq} was edited directly in storage. Now press Verify chain.</span>`;
};
if (S.audit.some((e) => e.tampered)) $("#tamper").textContent = "Undo tampering";

/* ---------- wiring ---------- */
function show(tab) {
  current = tab;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("active", s.id === "tab-" + tab));
  if (tab === "queue") renderQueue(); if (tab === "model") renderModel(); if (tab === "audit") renderAudit();
}
document.querySelectorAll("#tabs button").forEach((b) => b.onclick = () => show(b.dataset.tab));
$("#user").innerHTML = USERS.map((u) => `<option value="${u.id}">${u.name}</option>`).join("");
$("#user").value = S.user;
$("#user").onchange = () => { S.user = $("#user").value; save(); toast("Now signed in as " + me().name); if (openId && !$("#drawer").classList.contains("hidden")) openClient(openId); };
$("#fstatus").innerHTML += Object.entries(STATUS_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
["#search", "#fband", "#fstatus", "#fissues"].forEach((q) => $(q).oninput = () => { kpiFilter = null; renderQueue(); });
$("#close").onclick = () => $("#drawer").classList.add("hidden");
$("#drawer").onclick = (e) => { if (e.target.id === "drawer") $("#drawer").classList.add("hidden"); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#drawer").classList.add("hidden"); });
$("#reset").onclick = () => { if (confirm("Reset the demo? This clears your actions and the audit log in this browser.")) { localStorage.removeItem(STORE); location.reload(); } };
$("#tour").onclick = () => show("about");
$("#export").onclick = () => {
  const m = S.model, rows = [["id", "name", "type", "risk_points", "risk_band", "approved_band", "next_review", "status", "issues"]];
  for (const c of visible()) { const s = score(c, m); rows.push([c.id, c.name, c.kind, s.pts, s.band, c.approvedBand, nextReview(c, m), STATUS_LABEL[statusOf(c, m)], issues(c, m).map((i) => i.code).join(" ")]); }
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "review-queue.csv"; a.click();
  log("queue_exported", "", `${rows.length - 1} rows`);
};
if (fresh) { save(); log("demo_initialised", "", "40 synthetic clients generated"); }
show("queue");
