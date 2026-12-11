/**
 * Bot Telegram NonoPass — ventes en direct
 * ------------------------------------------------------------
 *  • Alertes instantanées : vente boutique, abonnement, pass offert
 *  • Commandes (réservées au propriétaire du bot) :
 *      /stats   — stats de vente (jour / mois / total)
 *      /ventes  — les 10 dernières ventes
 *      /aide    — liste des commandes
 *  • Bilan quotidien automatique (20:00 UTC par défaut,
 *    réglable avec TELEGRAM_DIGEST_HOUR)
 *
 * Configuration (env Render) :
 *   TELEGRAM_BOT_TOKEN  — obligatoire (donné par @BotFather)
 *   TELEGRAM_CHAT_ID    — optionnel : si absent, le premier /start
 *                         reçoit le bot et l'id est persisté dans state.json
 *
 * Sans token, le bot est simplement désactivé (aucune erreur).
 */
const BASE = "https://api.telegram.org/bot";

let token = process.env.TELEGRAM_BOT_TOKEN || "";
let ctx = null; // { users, orders, tickets, getChatId, setChatId }
let offset = 0;
let digestDay = "";

// --- Utilitaires ----------------------------------------------------------
const money = (cents) => `${(cents / 100).toFixed(2).replace(".", ",")} $`;

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
const ym = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

function shortDate(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const PRODUCT_LABELS = {
  "stlevis-monthly": "STLévis Mensuel",
  "rtc-1": "RTC 1 passage",
  "levi-mock": "Abonnement STLévis",
  "sub-mock": "Abonnement RTC",
  "admin-pass": "Pass offert",
};
const productLabel = (id) => PRODUCT_LABELS[id] || id;

async function api(method, payload) {
  const r = await fetch(`${BASE}${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {}),
  });
  return r.json();
}

/** Envoi dans le chat du propriétaire (silencieux si pas configuré) */
async function send(text) {
  const chatId = ctx && ctx.getChatId ? ctx.getChatId() : "";
  if (!token || !chatId) return false;
  try {
    const r = await api("sendMessage", { chat_id: chatId, text });
    if (!r.ok) console.error("[telegram] sendMessage:", r.description || "échec");
    return !!r.ok;
  } catch (e) {
    console.error("[telegram]", e.message);
    return false;
  }
}

// --- Statistiques ---------------------------------------------------------
// Le bot ne compte QUE les vrais paiements Stripe (o.real === true) :
// les ventes simulées (mocks, seed, tests) sont exclues des bilans.
const realOrders = () => ctx.orders.filter((o) => o.real === true);

function computeStats() {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const month = now.toISOString().slice(0, 7);
  const all = realOrders();
  const sum = (arr) => arr.reduce((s, o) => s + o.amount_cents, 0);
  const today = all.filter((o) => o.at.slice(0, 10) === day);
  const mon = all.filter((o) => o.at.slice(0, 7) === month);
  return {
    today: { n: today.length, cents: sum(today) },
    month: { n: mon.length, cents: sum(mon) },
    total: { n: all.length, cents: sum(all) },
    users: ctx.users.length,
    passes: ctx.tickets.filter((t) => t.status === "active").length,
  };
}

function statsText() {
  const s = computeStats();
  return [
    "📊 NonoPass — stats de vente",
    "",
    `Aujourd'hui : ${s.today.n} vente(s) · ${money(s.today.cents)}`,
    `Ce mois : ${s.month.n} vente(s) · ${money(s.month.cents)}`,
    `Total : ${s.total.n} vente(s) · ${money(s.total.cents)}`,
    "",
    `👥 Utilisateurs : ${s.users}`,
    `🎫 Pass actifs : ${s.passes}`,
  ].join("\n");
}

function salesText(limit = 10) {
  const rows = realOrders().sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!rows.length) return "🧾 Aucun paiement réel pour l'instant.";
  const lines = rows.map((o) => {
    const u = ctx.users.find((x) => x.id === o.user_id);
    return `${shortDate(o.at)} · ${u ? u.email : "client #" + o.user_id} · ${productLabel(o.product_id)} · ${money(o.amount_cents)}`;
  });
  return `🧾 ${rows.length} dernières ventes\n\n${lines.join("\n")}`;
}

const HELP = [
  "🤖 NonoPass — commandes",
  "",
  "/stats — stats de vente (jour / mois / total)",
  "/ventes — les 10 dernières ventes",
  "/bilan — bilan mensuel du mois écoulé",
  "/aide — cette aide",
].join("\n");

// --- Commandes ------------------------------------------------------------
async function handleMessage(msg) {
  const text = (msg.text || "").trim();
  if (!text.startsWith("/")) return;
  const chatId = String(msg.chat.id);
  const owner = ctx.getChatId();

  if (!owner) {
    // 1er message quel qu'il soit (Start, "salut"…) : on lie le bot à ce
    // chat — après ça, plus rien à taper, les alertes partent toutes seules
    ctx.setChatId(chatId);
    await send(
      "✅ Bot lié à ce chat.\n\n" +
      "🔔 Les notifications sont AUTOMATIQUES :\n" +
      "• 🛒 chaque vente\n• 💳 chaque abonnement\n• 🎁 chaque pass offert\n" +
      "• 🕘 un bilan quotidien\n• 📅 un bilan mensuel le 1er du mois\n\n" +
      "Tu n'as plus rien à taper. (Commandes facultatives : /stats, /ventes, /bilan, /aide)",
    );
    return;
  }
  if (chatId !== String(owner)) return; // autre personne : on ignore

  const cmd = text.split(/[@\s]/)[0];
  if (cmd === "/start" || cmd === "/aide") return send(HELP);
  if (cmd === "/stats") return send(statsText());
  if (cmd === "/ventes") return send(salesText());
  if (cmd === "/bilan") return send(monthlyText());
  return send("Commande inconnue — tape /aide");
}

// --- Polling --------------------------------------------------------------
async function poll() {
  if (!token) return;
  try {
    const r = await api("getUpdates", { offset, timeout: 0, limit: 10 });
    if (!r.ok) return;
    for (const u of r.result) {
      offset = u.update_id + 1;
      if (u.message) await handleMessage(u.message).catch((e) => console.error("[telegram]", e.message));
    }
  } catch (e) {
    console.error("[telegram] poll:", e.message);
  }
}

// --- Bilan mensuel (le 1er du mois, couvre le mois écoulé) ---------------
function monthlyText(refDate) {
  const now = refDate || new Date();
  // Mois écoulé = mois précédent par rapport à now
  const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const pm = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() - 1, 1));
  const key = ym(m), pkey = ym(pm);
  const label = `${MONTHS[m.getUTCMonth()]} ${m.getUTCFullYear()}`;
  const prevLabel = MONTHS[pm.getUTCMonth()];

  const sum = (arr) => arr.reduce((s, o) => s + o.amount_cents, 0);
  const real = realOrders();
  const monthOrders = real.filter((o) => o.at.slice(0, 7) === key);
  const prevOrders = real.filter((o) => o.at.slice(0, 7) === pkey);
  const cents = sum(monthOrders);
  const prevCents = sum(prevOrders);
  const variation = prevCents
    ? `${cents >= prevCents ? "+" : ""}${Math.round(((cents - prevCents) / prevCents) * 100)} % vs ${prevLabel}`
    : "premier mois de ventes";

  // Nouveaux inscrits du mois
  const newUsers = ctx.users.filter((u) => String(u.createdAt || "").slice(0, 7) === key).length;

  // Top 3 produits du mois
  const byProduct = {};
  for (const o of monthOrders) {
    const k = o.product_id;
    if (!byProduct[k]) byProduct[k] = { n: 0, cents: 0 };
    byProduct[k].n += 1;
    byProduct[k].cents += o.amount_cents;
  }
  const top = Object.entries(byProduct)
    .sort((a, b) => b[1].cents - a[1].cents)
    .slice(0, 3)
    .map(([id, v], i) => `${i + 1}. ${productLabel(id)} · ${v.n} vente(s) · ${money(v.cents)}`);

  const avg = monthOrders.length ? money(Math.round(cents / monthOrders.length)) : "—";

  return [
    `📅 Bilan mensuel — ${label}`,
    "",
    `💰 Chiffre d'affaires : ${money(cents)}`,
    `🛒 Ventes : ${monthOrders.length} (panier moyen ${avg})`,
    `📈 ${variation}`,
    "",
    `👥 Nouveaux inscrits : ${newUsers} (total ${ctx.users.length})`,
    `🎫 Pass actifs : ${ctx.tickets.filter((t) => t.status === "active").length}`,
    ...(top.length ? ["", "🏆 Top produits :", ...top] : []),
  ].join("\n");
}

// --- Bilan quotidien ------------------------------------------------------
function maybeDigest() {
  if (!token || !ctx.getChatId()) return;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const hour = Number(process.env.TELEGRAM_DIGEST_HOUR ?? 20);
  if (now.getUTCHours() === hour && digestDay !== day) {
    digestDay = day;
    send(`🕘 Bilan quotidien — ${day}\n\n${statsText()}`);
  }
}

// --- Bilan mensuel automatique (le 1er du mois, à l'heure du digest) ------
let monthlySentFor = "";
function maybeMonthlyDigest() {
  if (!token || !ctx.getChatId()) return;
  const now = new Date();
  const hour = Number(process.env.TELEGRAM_DIGEST_HOUR ?? 20);
  const month = now.toISOString().slice(0, 7);
  if (now.getUTCDate() === 1 && now.getUTCHours() === hour && monthlySentFor !== month) {
    monthlySentFor = month;
    send(monthlyText()); // couvre le mois écoulé (précédent)
  }
}

// --- Alertes (appelées par index.js) -------------------------------------
function notifySale({ email, name, label, cents, count }) {
  return send(
    `🛒 VENTE · ${name ? name + " · " : ""}${email}\n${label}${count > 1 ? ` ×${count}` : ""} · ${money(cents)}`,
  );
}
function notifySubscription({ email, name, plan, cents }) {
  return send(`💳 ABONNEMENT ${plan} · ${name ? name + " · " : ""}${email} · ${money(cents)}`);
}
function notifyPass({ email, name, label }) {
  return send(`🎁 PASS OFFERT · ${label} · ${name ? name + " · " : ""}${email}`);
}

// --- Alertes paiement DÉTAILLÉES (toutes les infos du client) --------------
const fmtWhen = (iso) => {
  const d = iso ? new Date(iso) : new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/**
 * Confirmation de paiement avec TOUTES les informations du client :
 * nom, email, user id, montant, forfait, moyen de paiement (marque + dernieres
 * chiffres), session Stripe, abonnement, date, source, billets activés.
 * Appelée par /stripe/confirm, le webhook Stripe et la réconciliation.
 */
function notifyPayment({
  name, email, userId, plan, label, cents, currency = "cad",
  sessionId, subscriptionId, card, source, activated, at,
}) {
  const lines = [
    `✅ PAIEMENT CONFIRMÉ · ${label || plan || "Abonnement"}`,
    "━━━━━━━━━━━━━━━━",
    `👤 Client : ${name || "—"}`,
    `📧 Email : ${email || "—"}`,
    userId ? `🆔 User ID : ${userId}` : null,
    `💰 Montant : ${money(cents)} ${String(currency || "cad").toUpperCase()}`,
    plan ? `📦 Forfait : ${plan}` : null,
    `💳 Paiement : ${card || "carte"}`,
    sessionId ? `🔑 Session : ${sessionId}` : null,
    subscriptionId ? `🔗 Abonnement : ${subscriptionId}` : null,
    `📅 Date : ${fmtWhen(at)}`,
    source ? `🧭 Source : ${source}` : null,
    "━━━━━━━━━━━━━━━━",
    activated && activated.length
      ? `🎟️ Billets activés :\n${activated.map((t) => `   • ${t}`).join("\n")}`
      : null,
  ].filter(Boolean);
  return send(lines.join("\n"));
}

/** Reçu de commande boutique : articles détaillés + infos client + paiement */
function notifyOrder({
  name, email, userId, items, cents, currency = "cad",
  sessionId, subscriptionId, card, source, at,
}) {
  const list = (items || []).map((i) => `   • ${i.title} ×${i.qty} — ${money(i.cents)}`).join("\n");
  const lines = [
    `🛒 COMMANDE REÇUE`,
    "━━━━━━━━━━━━━━━━",
    `👤 Client : ${name || "—"}`,
    `📧 Email : ${email || "—"}`,
    userId ? `🆔 User ID : ${userId}` : null,
    `💰 Total : ${money(cents)} ${String(currency || "cad").toUpperCase()}`,
    `📦 Articles :\n${list || "   —"}`,
    `💳 Paiement : ${card || "carte"}`,
    sessionId ? `🔑 Session : ${sessionId}` : null,
    subscriptionId ? `🔗 Abonnement : ${subscriptionId}` : null,
    `📅 Date : ${fmtWhen(at)}`,
    source ? `🧭 Source : ${source}` : null,
  ].filter(Boolean);
  return send(lines.join("\n"));
}

/** Renouvellement d'abonnement (facture Stripe payée automatiquement) */
function notifyRenewal({ name, email, plan, cents, currency = "cad", subscriptionId, next }) {
  return send(
    [
      `🔁 ABONNEMENT RENOUVELÉ · ${plan}`,
      "━━━━━━━━━━━━━━━━",
      `👤 Client : ${name || "—"}`,
      `📧 Email : ${email || "—"}`,
      `💰 Montant : ${money(cents)} ${String(currency || "cad").toUpperCase()}`,
      subscriptionId ? `🔗 Abonnement : ${subscriptionId}` : null,
      next ? `📅 Nouvelle échéance : ${fmtWhen(next)}` : null,
    ].filter(Boolean).join("\n"),
  );
}

// --- Démarrage ------------------------------------------------------------
function init(context) {
  ctx = context;
  if (!token) {
    console.log("[telegram] TELEGRAM_BOT_TOKEN absent → bot désactivé");
    return;
  }
  poll();
  setInterval(poll, 3000);
  setInterval(maybeDigest, 60_000);
  setInterval(maybeMonthlyDigest, 60_000);
  console.log("[telegram] bot Telegram actif (polling toutes les 3 s)");
}

module.exports = { init, send, statsText, notifySale, notifySubscription, notifyPass, notifyPayment, notifyOrder, notifyRenewal, monthlyText };
