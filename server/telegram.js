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
function computeStats() {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const month = now.toISOString().slice(0, 7);
  const sum = (arr) => arr.reduce((s, o) => s + o.amount_cents, 0);
  const today = ctx.orders.filter((o) => o.at.slice(0, 10) === day);
  const mon = ctx.orders.filter((o) => o.at.slice(0, 7) === month);
  return {
    today: { n: today.length, cents: sum(today) },
    month: { n: mon.length, cents: sum(mon) },
    total: { n: ctx.orders.length, cents: sum(ctx.orders) },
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
  const rows = [...ctx.orders].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!rows.length) return "🧾 Aucune vente pour l'instant.";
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
      "• 🛒 chaque vente\n• 💳 chaque abonnement\n• 🎁 chaque pass offert\n• 🕘 un bilan quotidien\n\n" +
      "Tu n'as plus rien à taper. (Commandes facultatives : /stats, /ventes, /aide)",
    );
    return;
  }
  if (chatId !== String(owner)) return; // autre personne : on ignore

  const cmd = text.split(/[@\s]/)[0];
  if (cmd === "/start" || cmd === "/aide") return send(HELP);
  if (cmd === "/stats") return send(statsText());
  if (cmd === "/ventes") return send(salesText());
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

// --- Alertes (appelées par index.js) -------------------------------------
function notifySale({ email, label, cents, count }) {
  return send(
    `🛒 VENTE · ${email}\n${label}${count > 1 ? ` ×${count}` : ""} · ${money(cents)}`,
  );
}
function notifySubscription({ email, plan, cents }) {
  return send(`💳 ABONNEMENT ${plan} · ${email} · ${money(cents)}`);
}
function notifyPass({ email, label }) {
  return send(`🎁 PASS OFFERT · ${label} · ${email}`);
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
  console.log("[telegram] bot Telegram actif (polling toutes les 3 s)");
}

module.exports = { init, send, notifySale, notifySubscription, notifyPass };
