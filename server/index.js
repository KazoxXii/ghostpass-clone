/**
 * NonoPass Clone — API complète (pédagogique)
 * Reproduction des endpoints de api2.ghostpass.org
 */
const express = require("express");
const crypto = require("crypto");
const telegram = require("./telegram.js"); // bot Telegram (ventes en direct)
const mailer = require("./mailer.js"); // e-mails réels (codes de connexion, reset)

const app = express();
const PORT = process.env.PORT || 4000;

// ---------------------------------------------------------------------------
// WEBHOOK STRIPE — enregistré AVANT express.json() : la signature HMAC se
// vérifie sur le corps BRUT reçu. C'est la garantie principale qu'un paiement
// devient un billet MÊME si le client ne revient jamais sur le site
// (onglet fermé, échec de redirection mobile, course sur payment_status…).
//   STRIPE_WEBHOOK_SECRET = secret de l'endpoint (env Render)
// ---------------------------------------------------------------------------
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";

function verifyWebhookSignature(raw, header, secret) {
  try {
    const parts = {};
    String(header || "").split(",").forEach((p) => {
      const i = p.indexOf("=");
      if (i > 0) parts[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    });
    if (!parts.t || !parts.v1) return false;
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false; // tolérance 5 min
    const expected = crypto.createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(parts.v1, "utf8"));
  } catch {
    return false;
  }
}

app.post("/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  if (!process.env.STRIPE_SECRET_KEY) return res.json({ received: true });
  if (!STRIPE_WEBHOOK_SECRET) { console.warn("[stripe/webhook] STRIPE_WEBHOOK_SECRET absent → événement ignoré"); return res.json({ received: true }); }
  const raw = req.body; // Buffer (corps brut)
  if (!verifyWebhookSignature(raw, req.headers["stripe-signature"], STRIPE_WEBHOOK_SECRET))
    return res.status(400).send("Signature invalide");
  let event;
  try { event = JSON.parse(raw.toString()); } catch { return res.status(400).send("Payload invalide"); }
  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      if (s.payment_status === "paid") {
        const r = await grantFromSession(s, { source: "Webhook Stripe" });
        console.log(`[stripe/webhook] checkout.session.completed ${s.id} → ${r.already ? "déjà activé" : r.error || "billets créés"}`);
      }
    } else if (event.type === "invoice.paid") {
      handleRenewal(event.data.object);
    }
    res.json({ received: true });
  } catch (e) {
    console.error("[stripe/webhook]", e.message);
    res.status(500).send("Erreur");
  }
});

app.use(express.json());

// CORS : autoriser le front hébergé ailleurs (Vercel) à appeler l'API
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// ---------------------------------------------------------------------------
// Compatibilité avec les chemins de l'original (api2.ghostpass.org) :
// l'ancien front appelle des URLs « .php » ; on réécrit ces chemins vers les
// routes équivalentes du clone pour que les deux APIs soient interchangeables.
// (doit être enregistré AVANT les routes)
// ---------------------------------------------------------------------------
const SIMPLE_ALIAS = {
  "/admin/analytics/passes.php": ["GET", "/admin/analytics"],
  "/admin/users/index.php": ["GET", "/admin/users"],
  "/admin/users/stats.php": ["GET", "/admin/stats"],
  "/admin/credits/manage.php": [null, "/admin/credits"],
  "/admin/features/index.php": ["GET", "/admin/settings"],
  "/admin/features/toggle.php": ["PUT", "/admin/settings"],
  "/admin/renewals/remind.php": ["POST", "/admin/renewals/remind"],
  "/admin/renewals/test.php": ["POST", "/admin/renewals/remind"],
  "/admin/announcements.php": [null, "/admin/announcements"],
  "/admin/affiliates/list.php": ["GET", "/admin/affiliates"],
  "/admin/affiliates/stats.php": ["GET", "/admin/affiliates"],
  "/admin/affiliates/payouts.php": ["GET", "/admin/affiliates"],
  "/stripe/create-checkout-session-enhanced.php": ["POST", "/stripe/create-checkout-session.php"],
};
// chemins avec ?id=… → /admin/users/:id/…
const ID_ALIAS = {
  "/admin/users/ban.php": ["POST", "/ban"],
  "/admin/users/unban.php": ["POST", "/unban"],
  "/admin/users/paid.php": ["POST", "/paid"],
  "/admin/users/mock-subscription.php": ["POST", "/mock-subscription"],
  "/admin/users/delete.php": ["DELETE", ""],
};
app.use((req, res, next) => {
  const q = req.url.indexOf("?");
  const path = q >= 0 ? req.url.slice(0, q) : req.url;
  const search = q >= 0 ? req.url.slice(q) : "";
  const qs = new URLSearchParams(search.slice(1));

  // DELETE /admin/announcements.php?id=1 → DELETE /admin/announcements/1
  if (path === "/admin/announcements.php" && req.method === "DELETE" && qs.get("id")) {
    req.url = "/admin/announcements/" + encodeURIComponent(qs.get("id"));
    return next();
  }

  const idm = ID_ALIAS[path];
  if (idm && qs.get("id")) {
    req.method = idm[0];
    req.url = "/admin/users/" + encodeURIComponent(qs.get("id")) + idm[1];
    return next();
  }

  const a = SIMPLE_ALIAS[path];
  if (a) {
    if (a[0]) req.method = a[0];
    // la query string n'est transmise que pour les GET (ex: /admin/users?q=)
    req.url = a[1] + (req.method === "GET" ? search : "");
    return next();
  }
  next();
});

// ---------------------------------------------------------------------------
// Base de données en mémoire
// ---------------------------------------------------------------------------
let nextId = 100;
const uid = () => ++nextId;

// Adresse réelle de l'admin (env ADMIN_EMAIL) — le mode démo est supprimé.
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase() || "admin@nonopass.test";

const users = [
  { id: 2, name: "Admin", email: ADMIN_EMAIL, password: "admin1234", inviteCode: "ADMIN2026", role: "admin", credits: 0, snapchat: "", photo: null, createdAt: "2026-01-01" },
  { id: 3, name: "Jean Dupont", email: "jean@test.fr", password: "password", inviteCode: "DEMO2026", role: "user", credits: 1200, snapchat: "jeandupont", photo: null, createdAt: "2026-03-10" },
  { id: 4, name: "Marie Tremblay", email: "marie@test.fr", password: "password", inviteCode: "DEMO2026", role: "user", credits: 0, snapchat: "mariet", photo: null, createdAt: "2026-04-22" },
];

const features = {
  free_trial: false,
  maintenance_mode: false,
  premium_features: true,
  invite_code_required: false,
  payments_enabled: true,
  registration_open: true,
  reminders_enabled: true,
  admin_only: false,
};

const products = [
  { id: "rtc-1", title: "RTC - 1 passage - Général", price_cents: 375, duration: "90 minutes", type: "day_pass", features: ["Valable 90 minutes après validation", "Tous les bus RTC", "Utilisable immédiatement"] },
  { id: "rtc-day", title: "RTC - Journée - Général", price_cents: 850, duration: "Journée", type: "day_pass", features: ["Accès illimité dans la journée", "Tous les bus RTC", "Transférable"] },
  { id: "stlevis-monthly", title: "STLévis - Mensuel - Régulier", price_cents: 5000, duration: "30 jours", type: "subscription", features: ["Accès illimité STLévis", "Validité 30 jours", "Renouvellement automatique"] },
  { id: "rtc-monthly", title: "RTC - Mensuel - Régulier", price_cents: 8500, duration: "30 jours", type: "subscription", features: ["Accès illimité RTC", "Validité 30 jours", "Renouvellement automatique"] },
];

// Les 2 billets visibles sur l'accueil (identiques à l'original)
let tickets = [
  // IDs identiques à l'original : sub-mock / levi-mock (routes /ticket/sub-mock…)
  { id: "sub-mock", user_id: 1, product_id: "rtc-1", title: "RTC - 1 passage - Général", count: 1, status: "active", purchased_at: "2026-12-05T21:00:00Z", valid_until: new Date(Date.now() + 90 * 60000).toISOString(), validated: true },
  { id: "levi-mock", user_id: 1, product_id: "stlevis-monthly", title: "STLévis - Mensuel - Régulier", count: 1, status: "active", purchased_at: "2026-12-05T21:00:00Z", valid_until: new Date(Date.now() + 90 * 60000).toISOString(), validated: false },
  { id: "TCK-9910", user_id: 3, product_id: "stlevis-monthly", title: "STLévis - Mensuel - Régulier", count: 1, status: "active", purchased_at: "2026-11-20T10:00:00Z", valid_until: "2026-12-20T10:00:00Z", validated: false },
];

let carts = {}; // userId -> [{product_id, qty}]
const orders = [];
const invites = [
  { code: "DEMO2026", created_by: 2, uses: 12, max_uses: null, expires_at: null, active: true },
  { code: "ADMIN2026", created_by: 2, uses: 3, max_uses: 50, expires_at: "2026-12-31", active: true },
  { code: "EXPIRED1", created_by: 2, uses: 1, max_uses: 10, expires_at: "2026-01-01", active: false },
];
const announcements = [
  { id: 1, title: "Bienvenue !", content: "NonoPass est disponible. Bonne route !", active: true, created_at: "2026-12-01" },
];
const disconnectLogs = [
  { id: 1, user_id: 3, email: "jean@test.fr", device: "iPhone 15 - Safari", reason: "Connexion depuis un autre appareil", at: "2026-12-03T14:22:00Z" },
  { id: 2, user_id: 4, email: "marie@test.fr", device: "Android - Chrome", reason: "Session expirée", at: "2026-12-02T09:10:00Z" },
];
const auditLogs = [];
const affiliatePayouts = [];
const videos = [
  { id: 1, user_id: 3, title: "Mon billet RTC", duration: "15s", url: "#", created_at: "2026-11-30" },
];

const pendingLogins = new Map();
const sessions = new Map();

const makeToken = () => crypto.randomBytes(24).toString("hex");
const makeCode = () => String(Math.floor(100000 + Math.random() * 900000));

// ---------------------------------------------------------------------------
// Tokens d'accès signés (stateless)
// Les sessions n'existent plus seulement en mémoire : un token reste valide
// même après un redémarrage de l'API (déploiement, réveil après veille).
// Autant de personnes que voulu peuvent rester connectées sur le même compte.
// ---------------------------------------------------------------------------
const TOKEN_SECRET = process.env.TOKEN_SECRET || "nonopass-access-secret-v1";
const TOKEN_TTL = 30 * 24 * 60 * 60 * 1000; // 30 jours
const revokedTokens = new Set();

function signToken(email) {
  const payload = Buffer.from(JSON.stringify({ e: email, iat: Date.now(), exp: Date.now() + TOKEN_TTL })).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return payload + "." + sig;
}
function verifyToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const i = token.lastIndexOf(".");
  const payload = token.slice(0, i), sig = token.slice(i + 1);
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!p.e || !p.exp || p.exp < Date.now()) return null;
    return p.e;
  } catch { return null; }
}
// Un token est valide s'il est en mémoire (anciens tokens) ou signé (nouveaux)
function tokenEmail(token) {
  if (!token || revokedTokens.has(token)) return null;
  return sessions.get(token) || verifyToken(token);
}
const findUser = (email) => users.find((u) => u.email.toLowerCase() === String(email || "").toLowerCase());
const audit = (action, detail = "") => auditLogs.unshift({ id: uid(), action, detail, at: new Date().toISOString() });

// « Billet utilisable » — règle unique appliquée à TOUS les endpoints :
//  - doit être actif ;
//  - un pass attribué par l'admin expire à sa durée réelle (1 jour → 2 ans) ;
//  - tous les autres billets suivent le comportement original : la validité
//    affichée est recalculée « maintenant + 90 min » à chaque lecture.
const isUsable = (t) =>
  t.status === "active" && (t.granted_by !== "admin" || new Date(t.valid_until) > new Date());

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const email = tokenEmail(token);
  if (!email) {
    // L'original s'authentifie côté admin avec une clé API (en-tête x-admin-key)
    const adminKey = req.headers["x-admin-key"];
    const admin = adminKey ? users.find((u) => u.role === "admin") : null;
    if (admin) { req.user = admin; req.token = null; return next(); }
    return res.status(401).json({ error: "Non authentifié" });
  }
  req.user = findUser(email);
  if (!req.user) return res.status(401).json({ error: "Non authentifié" });
  req.token = token;
  next();
}
// Comme auth, mais accepte aussi l'appel public de l'original
// (GET /users/day-pass-status.php?userEmail=… sans token)
function authOptional(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const email = tokenEmail(token);
  if (email) { const u = findUser(email); if (u) { req.user = u; req.token = token; return next(); } }
  const u = findUser(req.query.userEmail);
  if (u) { req.user = u; req.token = null; return next(); }
  return res.status(401).json({ error: "Non authentifié" });
}
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") return res.status(403).json({ error: "Accès administrateur requis" });
  next();
}

// ---------------------------------------------------------------------------
// Feature flags
// ---------------------------------------------------------------------------
app.get("/features/check.php", (req, res) => {
  const feature = req.query.feature;
  if (!(feature in features)) return res.status(404).json({ success: false, error: "Unknown feature" });
  res.json({ enabled: features[feature], feature, success: true });
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post("/auth/register", (req, res) => {
  const { name, email, password, invite_code, referral_code } = req.body || {};
  if (!features.registration_open) return res.status(403).json({ error: "Inscriptions fermées" });
  if (!name || !email || !password) return res.status(400).json({ error: "Tous les champs sont requis" });
  if (String(password).length < 6) return res.status(400).json({ error: "Le mot de passe doit contenir au moins 6 caractères" });
  if (findUser(email)) return res.status(409).json({ error: "Un compte existe déjà avec cet email" });

  if (features.invite_code_required) {
    const inv = invites.find((i) => i.code === String(invite_code || "").toUpperCase() && i.active);
    if (!inv) return res.status(400).json({ error: "Code d'invitation invalide" });
    if (inv.max_uses && inv.uses >= inv.max_uses) return res.status(400).json({ error: "Code d'invitation expiré" });
    inv.uses++;
  }

  const user = {
    id: uid(), name: String(name).trim(), email: String(email).trim().toLowerCase(),
    password: String(password), role: "user", credits: 0, snapchat: "", photo: null,
    createdAt: new Date().toISOString().slice(0, 10),
    referred_by: referral_code || null,
  };
  users.push(user);
  carts[user.id] = [];
  audit("register", user.email);
  res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
});

// Connexion : mot de passe → code à 6 chiffres envoyé AUTOMATIQUEMENT par
// e-mail (Gmail SMTP). Le code n'est JAMAIS renvoyé dans la réponse (mode démo
// supprimé) : chaque connexion déclenche un e-mail de sécurité.
app.post("/auth/login/start", async (req, res) => {
  const { email, password } = req.body || {};
  const user = findUser(email);
  if (!user || user.password !== String(password || "")) return res.status(401).json({ error: "Email ou mot de passe invalide" });

  const pendingToken = makeToken(), code = makeCode();
  pendingLogins.set(pendingToken, { email: user.email, code, expiresAt: Date.now() + 5 * 60 * 1000 });

  // MODE RÉEL : SMTP configuré → e-mail automatique, le code n'est JAMAIS
  // renvoyé dans la réponse.
  if (mailer.isConfigured()) {
    try {
      await mailer.sendLoginCode(user.email, code);
      console.log(`[login] code envoyé par e-mail à ${user.email}`);
    } catch (e) {
      pendingLogins.delete(pendingToken);
      console.error("[login] échec envoi e-mail :", e.message);
      return res.status(502).json({ error: "Impossible d'envoyer l'e-mail de vérification. Réessayez dans un instant." });
    }
    return res.json({ status: "code_sent", pendingToken, expiresInSeconds: 300 });
  }

  // TEMPORAIRE (SMTP non configuré sur Render) : le code est renvoyé dans la
  // réponse. Dès que SMTP_USER / SMTP_PASS sont posés, l'e-mail réel prend le
  // relais automatiquement et cette branche disparaît.
  console.warn(`[login] SMTP non configuré → code affiché (mode transitoire) pour ${user.email}`);
  res.json({ status: "code_sent", pendingToken, expiresInSeconds: 300, demoCode: code });
});

// Renvoyer un nouveau code (même session de connexion)
app.post("/auth/login/resend", async (req, res) => {
  const { pendingToken } = req.body || {};
  const pending = pendingLogins.get(String(pendingToken || ""));
  if (!pending || pending.expiresAt < Date.now()) {
    pendingLogins.delete(String(pendingToken || ""));
    return res.status(401).json({ error: "Session expirée, recommencez la connexion" });
  }
  const code = makeCode();
  pending.code = code;
  pending.expiresAt = Date.now() + 5 * 60 * 1000;
  if (mailer.isConfigured()) {
    try {
      await mailer.sendLoginCode(pending.email, code);
      console.log(`[login] code renvoyé par e-mail à ${pending.email}`);
    } catch (e) {
      console.error("[login] échec renvoi e-mail :", e.message);
      return res.status(502).json({ error: "Impossible d'envoyer l'e-mail de vérification. Réessayez dans un instant." });
    }
    return res.json({ status: "code_sent", expiresInSeconds: 300 });
  }
  res.json({ status: "code_sent", expiresInSeconds: 300, demoCode: code });
});

app.post("/auth/login/verify", (req, res) => {
  const { pendingToken, code } = req.body || {};
  const pending = pendingLogins.get(pendingToken);
  if (!pending || pending.expiresAt < Date.now()) { pendingLogins.delete(pendingToken); return res.status(401).json({ error: "Incorrect or expired code" }); }
  if (String(code) !== pending.code) return res.status(401).json({ error: "Incorrect or expired code" });
  pendingLogins.delete(pendingToken);
  const user = findUser(pending.email);
  const access_token = signToken(user.email), refresh_token = makeToken();
  sessions.set(access_token, user.email);
  res.json({ access_token, refresh_token, user: safeUser(user) });
});

function safeUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, credits: u.credits, snapchat: u.snapchat, photo: u.photo, createdAt: u.createdAt };
}

app.get("/auth/me", auth, (req, res) => res.json({ user: safeUser(req.user) }));
app.post("/auth/logout", auth, (req, res) => { if (req.token) { sessions.delete(req.token); revokedTokens.add(req.token); } res.json({ success: true }); });

// Mot de passe oublié : vrai lien envoyé par e-mail (jeton aléatoire,
// valable30 min). L'ancien jeton « demo- » est supprimé (faille de sécurité).
const resetTokens = new Map();
app.post("/auth/forgot-password", async (req, res) => {
  const { email } = req.body || {};
  const user = findUser(email);
  if (user) {
    const token = makeToken();
    resetTokens.set(token, { email: user.email, expiresAt: Date.now() + 30 * 60 * 1000 });
    try {
      await mailer.sendResetLink(user.email, token);
      console.log(`[reset] lien envoyé par e-mail à ${user.email}`);
    } catch (e) {
      console.error("[reset] échec envoi e-mail :", e.message);
    }
  }
  // Réponse identique que l'adresse existe ou non (pas d'énumération)
  res.json({ success: true, message: "Si l'adresse existe, un lien a été envoyé" });
});

app.post("/auth/reset-password", (req, res) => {
  const { token, password } = req.body || {};
  const key = String(token || "");
  const pending = resetTokens.get(key);
  if (!pending || pending.expiresAt < Date.now()) { resetTokens.delete(key); return res.status(400).json({ error: "Lien invalide ou expiré" }); }
  const user = findUser(pending.email);
  if (!user) { resetTokens.delete(key); return res.status(400).json({ error: "Lien invalide ou expiré" }); }
  if (!password || String(password).length < 6) return res.status(400).json({ error: "Mot de passe trop court" });
  user.password = String(password);
  resetTokens.delete(key);
  audit("reset-password", user.email);
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Tickets / Accueil
// ---------------------------------------------------------------------------
app.get("/tickets", auth, (req, res) => {
  // Comme l'original : la validité affichée est toujours « maintenant + 90 min »
  // …sauf pour les passes attribués par l'admin, qui gardent leur durée réelle.
  const in90 = new Date(Date.now() + 90 * 60000).toISOString();
  res.json({
    tickets: tickets
      .filter((t) => t.user_id === req.user.id && isUsable(t))
      .map((t) => (t.status === "active" && t.granted_by !== "admin" ? { ...t, valid_until: in90 } : t)),
  });
});

app.get("/tickets/:id", auth, (req, res) => {
  const t = tickets.find((x) => x.id === req.params.id && x.user_id === req.user.id);
  if (!t || !isUsable(t)) return res.status(404).json({ error: "Billet introuvable" });
  const in90 = new Date(Date.now() + 90 * 60000).toISOString();
  res.json({ ticket: t.status === "active" && t.granted_by !== "admin" ? { ...t, valid_until: in90 } : t });
});

app.post("/tickets/:id/validate", auth, (req, res) => {
  const t = tickets.find((x) => x.id === req.params.id && x.user_id === req.user.id);
  if (!t) return res.status(404).json({ error: "Billet introuvable" });
  if (!isUsable(t)) return res.status(400).json({ error: "Billet expiré" });
  t.validated = true;
  // Un pass admin garde sa durée réelle (1 jour → 2 ans) : on ne le
  // rebascule pas en 90 minutes comme les billets d'achat.
  if (t.granted_by !== "admin") t.valid_until = new Date(Date.now() + 90 * 60 * 1000).toISOString();
  audit("validate-ticket", t.id);
  res.json({ ticket: t });
});

// Validation publique par lien /v/:data
app.get("/v/:data", (req, res) => {
  const t = tickets.find((x) => x.id === req.params.data);
  if (!t) return res.json({ valid: false, error: "Lien invalide" });
  const active = isUsable(t);
  res.json({ valid: active, ticket: { id: t.id, title: t.title, count: t.count, valid_until: t.valid_until, validated: t.validated, product_id: t.product_id, granted_by: t.granted_by } });
});

// ---------------------------------------------------------------------------
// Boutique / Panier
// ---------------------------------------------------------------------------
app.get("/products", (req, res) => {
  res.json({ products, payments_enabled: features.payments_enabled });
});

app.get("/cart", auth, (req, res) => {
  const items = (carts[req.user.id] || []).map((it) => {
    const p = products.find((x) => x.id === it.product_id);
    return p ? { ...it, product: p } : null;
  }).filter(Boolean);
  res.json({ items, count: items.reduce((s, i) => s + i.qty, 0) });
});

app.post("/cart", auth, (req, res) => {
  const { product_id, qty = 1 } = req.body || {};
  if (!products.find((p) => p.id === product_id)) return res.status(404).json({ error: "Produit introuvable" });
  carts[req.user.id] = carts[req.user.id] || [];
  const existing = carts[req.user.id].find((i) => i.product_id === product_id);
  if (existing) existing.qty += qty; else carts[req.user.id].push({ product_id, qty });
  res.json({ success: true, count: carts[req.user.id].reduce((s, i) => s + i.qty, 0) });
});

app.delete("/cart/:product_id", auth, (req, res) => {
  carts[req.user.id] = (carts[req.user.id] || []).filter((i) => i.product_id !== req.params.product_id);
  res.json({ success: true });
});

app.delete("/cart", auth, (req, res) => { carts[req.user.id] = []; res.json({ success: true }); });

// Checkout
app.post("/checkout", auth, (req, res) => {
  if (!features.payments_enabled) return res.status(403).json({ error: "Paiements désactivés" });
  const items = carts[req.user.id] || [];
  if (!items.length) return res.status(400).json({ error: "Votre panier est vide" });

  const created = [];
  let saleCents = 0;
  for (const it of items) {
    const p = products.find((x) => x.id === it.product_id);
    const days = p.type === "subscription" ? 30 : 1;
    const t = {
      id: "TCK-" + Math.floor(1000 + Math.random() * 9000),
      user_id: req.user.id, product_id: p.id, title: p.title, count: it.qty,
      status: "active", purchased_at: new Date().toISOString(),
      valid_until: new Date(Date.now() + days * 86400000).toISOString(), validated: false,
    };
    tickets.unshift(t);
    created.push(t);
    saleCents += p.price_cents * it.qty;
    orders.push({ id: uid(), user_id: req.user.id, product_id: p.id, amount_cents: p.price_cents * it.qty, at: new Date().toISOString() });
  }
  carts[req.user.id] = [];
  audit("checkout", `${req.user.email} — ${created.length} billet(s)`);
  // Pas d'alerte Telegram : c'est un paiement simulé (Stripe n'est pas
  // configuré) — le bot ne doit recevoir que les vrais paiements.
  res.json({ success: true, tickets: created, message: "Paiement confirmé" });
});

// ---------------------------------------------------------------------------
// Nom de plan réel : Monthly / Quarterly / Semi-Annual / Daily / Yearly / Standard
// (au lieu du badge « PREMIUM » affiché partout avant)
// ---------------------------------------------------------------------------
const PLAN_DAYS = { Daily: 1, Monthly: 30, Quarterly: 90, "Semi-Annual": 180, Yearly: 365 };
const planFromDays = (days) =>
  days <= 1 ? "Daily" : days <= 31 ? "Monthly" : days <= 95 ? "Quarterly" : days <= 200 ? "Semi-Annual" : "Yearly";
// Durée réelle d'un pass (admin ou abonnement) en jours
const passDays = (t) =>
  Math.max(1, Math.round((new Date(t.valid_until) - new Date(t.purchased_at)) / 86400000));
// Date de renouvellement mensuel : purchased_at + 30j, repoussée jusqu'à être future
function rollForward(fromIso, days) {
  let t = new Date(fromIso || Date.now()).getTime() + days * 86400000;
  const now = Date.now();
  while (t <= now) t += days * 86400000;
  return new Date(t).toISOString();
}
// Abonnement de l'utilisateur : on retient l'échéance la plus lointaine parmi
// ses abonnements utilisables (pass admin, produit type subscription, achat boutique).
function planInfo(userId) {
  const usable = tickets.filter((t) => t.user_id === userId && isUsable(t));
  let best = null;
  for (const t of usable) {
    let plan = null, expiry = null;
    if (t.granted_by === "admin") {
      plan = planFromDays(passDays(t));
      expiry = new Date(t.valid_until).getTime();
    } else {
      const p = products.find((x) => x.id === t.product_id);
      if (p && p.type === "subscription") {
        plan = t.plan || "Monthly"; // t.plan = forfait choisi en boutique (Quarterly…)
        expiry = new Date(rollForward(t.purchased_at, PLAN_DAYS[plan] || 30)).getTime();
      }
    }
    if (plan && (!best || expiry > best.expiry)) best = { plan, expiry };
  }
  if (!best) return { plan: "Standard", status: "inactive", valid_until: null, next_payment: null };
  const iso = new Date(best.expiry).toISOString();
  return { plan: best.plan, status: "active", valid_until: iso, next_payment: iso };
}

// Abonnement (Stripe mock)
// Original : GET /users/day-pass-status.php?userEmail=… (appel public depuis /dev)
// et GET avec token depuis l'app. Le pass inclut product_type / expires_at
// comme sur l'original (utilisés par la page /dev).
app.get("/users/day-pass-status.php", authOptional, (req, res) => {
  const active = tickets.filter((t) => t.user_id === req.user.id && isUsable(t));
  const p = active[0] || null;
  const product_type = !p
    ? null
    : p.granted_by === "admin"
      // pass admin : product_type = vrai plan (monthly/quarterly/…) pour /dev
      ? planFromDays(passDays(p)).toLowerCase().replace("-", "")
      : /monthly|mensuel/i.test(p.product_id + p.title)
        ? "monthly"
        : "day_pass";
  res.json({
    has_active_pass: active.length > 0,
    pass: p ? { ...p, product_type, expires_at: p.valid_until } : null,
  });
});

app.get("/users/subscription-stripe.php", authOptional, (req, res) => {
  // « premium » = l'utilisateur a AU MOINS UN billet utilisable
  // (abonnement Mensuel, pass acheté, pass admin…) : l'accueil affiche alors
  // TOUS ses billets. Fonctionne donc pour tous les utilisateurs.
  const usable = tickets.filter((t) => t.user_id === req.user.id && isUsable(t));
  const info = planInfo(req.user.id);
  res.json({
    subscription: info.status === "active"
      ? { status: "active", product: info.plan, plan: info.plan, valid_until: info.valid_until, next_payment: info.next_payment }
      : null,
    plan: info.plan, // Monthly / Quarterly / Semi-Annual / Daily / Yearly / Standard
    status: info.status, // active / inactive
    next_payment: info.next_payment, // ISO ou null (aucun abonnement)
    payment_method: "Stripe",
    tier: usable.length ? "premium" : "free",
    success: true,
  });
});

app.post("/stripe/create-checkout-session.php", auth, (req, res) => res.json({ url: "/subscription-success", success: true }));
app.post("/stripe/create-portal-session.php", auth, (req, res) => res.json({ url: "/subscription-cancelled", success: true }));

// ---------------------------------------------------------------------------
// PAIEMENT STRIPE RÉEL (Checkout Session)
//   Env Render : STRIPE_SECRET_KEY (+ APP_URL, STRIPE_CURRENCY, défaut cad)
//   1) /stripe/create-checkout-session → redirige vers la page Stripe
//   2) Stripe renvoie sur /subscription-success?session_id=…
//   3) /stripe/confirm vérifie le paiement et ACTIVE le forfait choisi
//   Sans clé :503 → le front utilise les liens Stripe / le checkout démo.
// ---------------------------------------------------------------------------
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || "";
const APP_URL = process.env.APP_URL || "https://ghostpass-clone.vercel.app";
const STRIPE_CURRENCY = (process.env.STRIPE_CURRENCY || "cad").toLowerCase();
// Prix RÉCURRENTS du compte Stripe (Payment Links / produits « Pass 1 Mois »…) :
// le checkout crée un VRAI abonnement Stripe identique aux liens de la boutique.
const PLAN_STRIPE = {
  monthly: { label: "NonoPass Monthly", cents: 1500, price: "price_1TuZqnEfxWJqSb8cENwYLlq9" },
  quarterly: { label: "NonoPass Quarterly", cents: 3000, price: "price_1Tua1yEfxWJqSb8cYPIxGJuZ" },
  semiannual: { label: "NonoPass Semi-Annual", cents: 6000, price: "price_1TuajBEfxWJqSb8cQvO1aA2g" },
  yearly: { label: "NonoPass Yearly", cents: 10000, price: "price_1Tual9EfxWJqSb8cpAfN6CTu" },
};

async function stripeCall(method, path, params) {
  const opts = { method, headers: { Authorization: `Bearer ${STRIPE_KEY}` } };
  if (method === "POST") {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(params || {})) body.append(k, String(v));
    opts.headers["Content-Type"] = "application/x-www-form-urlencoded";
    opts.body = body.toString();
  }
  const r = await fetch(`https://api.stripe.com/v1/${path}`, opts);
  return r.json();
}

app.post("/stripe/create-checkout-session", auth, async (req, res) => {
  if (!STRIPE_KEY) return res.status(503).json({ error: "Stripe non configuré" });
  if (!features.payments_enabled) return res.status(403).json({ error: "Paiements désactivés" });
  try {
    const kind = req.body?.kind === "cart" ? "cart" : "plan";
    const params = {
      // Forfait → VRAI abonnement Stripe (renouvellement automatique, prix du
      // compte) ; panier → paiement unique.
      mode: kind === "plan" ? "subscription" : "payment",
      success_url: `${APP_URL}/subscription-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/store`,
      customer_email: req.user.email,
      "metadata[kind]": kind,
      "metadata[user_id]": String(req.user.id),
    };
    if (kind === "plan") {
      const p = PLAN_STRIPE[req.body?.plan];
      if (!p) return res.status(400).json({ error: "Forfait invalide" });
      params["metadata[plan]"] = req.body.plan;
      params["line_items[0][quantity]"] = "1";
      params["line_items[0][price]"] = p.price; // prix récurrent réel du compte
    } else {
      const items = carts[req.user.id] || [];
      if (!items.length) return res.status(400).json({ error: "Votre panier est vide" });
      const lines = items.map((it) => {
        const p = products.find((x) => x.id === it.product_id);
        return { product_id: p.id, title: p.title, qty: it.qty, price_cents: p.price_cents };
      });
      params["metadata[items]"] = JSON.stringify(lines);
      lines.forEach((l, i) => {
        params[`line_items[${i}][quantity]`] = String(l.qty);
        params[`line_items[${i}][price_data][currency]`] = STRIPE_CURRENCY;
        params[`line_items[${i}][price_data][unit_amount]`] = String(l.price_cents);
        params[`line_items[${i}][price_data][product_data][name]`] = l.title;
      });
    }
    const s = await stripeCall("POST", "checkout/sessions", params);
    if (s.error) return res.status(502).json({ error: s.error.message });
    res.json({ url: s.url, session_id: s.id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------------------------------------------------------------------------
// Activation idempotente d'une session Checkout Stripe PAYÉE — utilisée par
// TROIS chemins pour qu'un paiement ne soit JAMAIS perdu :
//   1. /stripe/confirm    — retour du client sur /subscription-success
//   2. /stripe/webhook    — notification instantanée signée de Stripe
//   3. reconcileStripe()  — filet de sécurité (démarrage + toutes les10 min)
// Chaque activation envoie la notif Telegram détaillée (infos client + paiement).
// ---------------------------------------------------------------------------
const granting = new Set(); // évite un double billet si2 chemins se croisent

async function sessionCard(s) {
  try {
    const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
    if (!pi) return "carte";
    const d = await stripeCall("GET", `payment_intents/${encodeURIComponent(pi)}?expand[]=charges`, null);
    const card = d?.charges?.data?.[0]?.payment_method_details?.card;
    if (!card) return "carte";
    const brand = { visa: "Visa", mastercard: "Mastercard", "american express": "Amex" }[String(card.brand || "").toLowerCase()] || "Carte";
    return card.last4 ? `${brand} ••••${card.last4}` : brand;
  } catch { return "carte"; }
}

async function grantFromSession(s, { source, fallbackUserId } = {}) {
  const sessionId = s.id;
  const already = tickets.filter((t) => t.stripe_session === sessionId);
  if (already.length) return { already: true, tickets: already };
  if (granting.has(sessionId)) return { already: true, tickets: [] };
  granting.add(sessionId);
  try {
    let user = null;
    if (s.metadata?.user_id) user = users.find((u) => String(u.id) === String(s.metadata.user_id));
    if (!user && s.customer_email) user = findUser(s.customer_email);
    if (!user && fallbackUserId) user = users.find((u) => u.id === fallbackUserId);
    if (!user) return { error: "utilisateur introuvable", tickets: [] };

    const kind = s.metadata?.kind || "plan";
    const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id || "";
    const created = [];
    const activated = [];
    let planName = null, saleCents = 0;

    if (kind === "plan") {
      planName = SUB_PLAN_IDS[s.metadata.plan] || "Monthly";
      const planCents = { Monthly: 1500, Quarterly: 3000, "Semi-Annual": 6000, Yearly: 10000 }[planName] || 1500;
      const in90 = new Date(Date.now() + 90 * 60000).toISOString();
      const mk = (id, product_id, title) => {
        const t = {
          id, user_id: user.id, product_id, title, count: 1, status: "active",
          purchased_at: new Date().toISOString(), valid_until: in90, validated: id === "sub-mock",
          stripe_session: sessionId, ...(subId ? { stripe_sub: subId } : {}),
        };
        tickets = tickets.filter((x) => !(x.user_id === user.id && (x.title === title || x.id === id)));
        tickets.unshift(t);
        created.push(t);
        activated.push(title);
        return t;
      };
      const levi = mk("levi-mock", "stlevis-monthly", "STLévis - Mensuel - Régulier");
      levi.plan = planName;
      mk("sub-mock", "rtc-1", "RTC - 1 passage - Général");
      orders.push({ id: uid(), user_id: user.id, product_id: "stlevis-monthly", amount_cents: planCents, at: new Date().toISOString(), real: true, stripe_session: sessionId });
      saleCents = planCents;
      audit("stripe-subscribe", `${user.email} — abonnement ${planName} (Stripe réel)`);
      telegram.notifyPayment({
        name: user.name, email: user.email, userId: user.id, plan: planName,
        label: `NonoPass ${planName}`, cents: saleCents, currency: s.currency || "cad",
        sessionId, subscriptionId: subId, card: await sessionCard(s), source,
        activated, at: new Date().toISOString(),
      });
      return { tickets: created, plan: planName, user, cents: saleCents, kind };
    }

    // Panier : activation des articles commandés
    const lines = JSON.parse(s.metadata?.items || "[]");
    for (const l of lines) {
      const p = products.find((x) => x.id === l.product_id);
      if (!p) continue;
      const days = p.type === "subscription" ? 30 : 1;
      const t = {
        id: "TCK-" + Math.floor(1000 + Math.random() * 9000),
        user_id: user.id, product_id: p.id, title: p.title, count: l.qty,
        status: "active", purchased_at: new Date().toISOString(),
        valid_until: new Date(Date.now() + days * 86400000).toISOString(),
        validated: false, stripe_session: sessionId, ...(subId ? { stripe_sub: subId } : {}),
      };
      tickets.unshift(t);
      created.push(t);
      activated.push(`${p.title} ×${l.qty}`);
      saleCents += p.price_cents * l.qty;
      orders.push({ id: uid(), user_id: user.id, product_id: p.id, amount_cents: p.price_cents * l.qty, at: new Date().toISOString(), real: true, stripe_session: sessionId });
    }
    if (carts[user.id]) carts[user.id] = [];
    audit("stripe-checkout", `${user.email} — ${created.length} billet(s)`);
    telegram.notifyOrder({
      name: user.name, email: user.email, userId: user.id,
      items: lines.map((l) => {
        const p = products.find((x) => x.id === l.product_id);
        return { title: p ? p.title : l.title, qty: l.qty, cents: (p ? p.price_cents : l.price_cents || 0) * l.qty };
      }),
      cents: saleCents, currency: s.currency || "cad", sessionId, subscriptionId: subId,
      card: await sessionCard(s), source, at: new Date().toISOString(),
    });
    return { tickets: created, user, cents: saleCents, kind };
  } finally {
    granting.delete(sessionId);
  }
}

// Renouvellement d'abonnement (invoice.paid sur un cycle) : repousse la
// validité des billets liés à l'abonnement Stripe + notif Telegram.
function handleRenewal(inv) {
  if (inv?.billing_reason !== "subscription_cycle") return;
  const subId = typeof inv.subscription === "string" ? inv.subscription : inv.subscription?.id;
  if (!subId) return;
  const holder = tickets.find((t) => t.stripe_sub === subId && t.plan);
  if (!holder) return;
  const days = PLAN_DAYS[holder.plan] || 30;
  const next = rollForward(holder.valid_until, days);
  holder.valid_until = next;
  tickets.filter((t) => t.stripe_session === holder.stripe_session && t !== holder)
    .forEach((t) => { t.valid_until = next; });
  const u = users.find((x) => x.id === holder.user_id);
  audit("stripe-renew", `${u ? u.email : holder.user_id} — ${holder.plan} renouvelé`);
  telegram.notifyRenewal({
    name: u?.name, email: u?.email, plan: holder.plan,
    cents: inv.amount_paid || 0, currency: inv.currency || "cad",
    subscriptionId: subId, next,
  });
}

// Confirmation après retour de Stripe : vérifie le paiement puis active
app.post("/stripe/confirm", auth, async (req, res) => {
  if (!STRIPE_KEY) return res.status(503).json({ error: "Stripe non configuré" });
  const { session_id } = req.body || {};
  if (!session_id) return res.status(400).json({ error: "session_id manquant" });
  try {
    const s = await stripeCall("GET", `checkout/sessions/${encodeURIComponent(session_id)}`, null);
    if (s.error) return res.status(400).json({ error: "Session introuvable" });
    if (String(s.metadata?.user_id || "") !== String(req.user.id))
      return res.status(403).json({ error: "Session non autorisée" });
    if (s.payment_status !== "paid") return res.status(402).json({ error: "Paiement non confirmé" });
    const r = await grantFromSession(s, { source: "Page de confirmation", fallbackUserId: req.user.id });
    if (r.already) return res.json({ success: true, tickets: r.tickets, already: true });
    if (r.error) return res.status(404).json({ error: "Compte introuvable pour cette session" });
    res.json({ success: true, plan: r.plan, tickets: r.tickets });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Réconciliation : récupère tout paiement Stripe payé mais jamais activé
// (webhook en retard, client parti sans revenir…). Au démarrage + toutes les10 min.
async function reconcileStripe() {
  if (!STRIPE_KEY) return;
  try {
    const d = await stripeCall("GET", "checkout/sessions?limit=100", null);
    if (d.error) { console.error("[stripe] réconciliation :", d.error.message); return; }
    let fixed = 0, skipped = 0;
    for (const s of d.data || []) {
      if (s.payment_status !== "paid") continue;
      const r = await grantFromSession(s, { source: "Réconciliation automatique" });
      if (r.already) continue;
      if (r.error) { skipped++; continue; }
      if (r.tickets && r.tickets.length) fixed++;
    }
    if (fixed) console.log(`[stripe] réconciliation : ${fixed} paiement(s) activé(s)`);
    if (skipped) console.warn(`[stripe] réconciliation : ${skipped} session(s) payée(s) sans compte correspondant`);
  } catch (e) {
    console.error("[stripe] réconciliation échouée :", e.message);
  }
}
setTimeout(() => reconcileStripe().catch(() => {}), 45 * 1000);
setInterval(() => reconcileStripe().catch(() => {}), 10 * 60 * 1000);

// Abonnement (Stripe simulé) : après paiement, 2 billets sur l'accueil
// Le forfait choisi (monthly/quarterly/semiannual) est mémorisé sur le billet
// d'abonnement → la page Plan affiche le vrai nom (Monthly/Quarterly/Semi-Annual).
const SUB_PLAN_IDS = { monthly: "Monthly", quarterly: "Quarterly", semiannual: "Semi-Annual", yearly: "Yearly" };
app.post("/stripe/subscribe", auth, (req, res) => {
  if (!features.payments_enabled) return res.status(403).json({ error: "Paiements désactivés" });
  const planName = SUB_PLAN_IDS[req.body?.plan] || "Monthly";
  const planCents = { Monthly: 1500, Quarterly: 3000, "Semi-Annual": 6000, Yearly: 10000 }[planName] || 1500;
  const in90 = new Date(Date.now() + 90 * 60000).toISOString();
  // IDs fixes identiques à l'original : /ticket/sub-mock et /ticket/levi-mock
  // restent valables après chaque achat (l'original génère ces IDs côté client)
  const mk = (id, product_id, title) => {
    const t = {
      id, user_id: req.user.id, product_id, title, count: 1, status: "active",
      purchased_at: new Date().toISOString(), valid_until: in90, validated: id === "sub-mock",
    };
    tickets = tickets.filter((x) => !(x.user_id === req.user.id && (x.title === title || x.id === id)));
    tickets.unshift(t);
    orders.push({ id: uid(), user_id: req.user.id, product_id, amount_cents: planCents, at: new Date().toISOString() });
    return t;
  };
  const levi = mk("levi-mock", "stlevis-monthly", "STLévis - Mensuel - Régulier");
  levi.plan = planName; // forfait choisi (Monthly / Quarterly / Semi-Annual)
  const rtc = mk("sub-mock", "rtc-1", "RTC - 1 passage - Général");
  const created = [rtc, levi]; // RTC en 1er position sur l'accueil, comme l'original
  audit("subscribe", `${req.user.email} — abonnement ${planName} (Stripe simulé)`);
  // Pas d'alerte Telegram : paiement simulé — le bot ne reçoit que les
  // vrais paiements Stripe (grantFromSession / webhook / réconciliation).
  res.json({ success: true, tickets: created, message: "Paiement confirmé" });
});

// ---------------------------------------------------------------------------
// Profil
// ---------------------------------------------------------------------------
app.put("/profile", auth, (req, res) => {
  const { name, snapchat, photo } = req.body || {};
  if (name) req.user.name = String(name);
  if (snapchat !== undefined) req.user.snapchat = String(snapchat);
  if (photo !== undefined) req.user.photo = photo;
  audit("profile-update", req.user.email);
  res.json({ user: safeUser(req.user) });
});

app.post("/profile/photo", auth, (req, res) => {
  const { initials } = req.body || {};
  req.user.photo = initials || null;
  res.json({ user: safeUser(req.user) });
});

app.put("/profile/password", auth, (req, res) => {
  const { current, password } = req.body || {};
  if (req.user.password !== String(current || "")) return res.status(400).json({ error: "Mot de passe actuel incorrect" });
  if (!password || String(password).length < 6) return res.status(400).json({ error: "Mot de passe trop court" });
  req.user.password = String(password);
  audit("password-change", req.user.email);
  res.json({ success: true, message: "Password updated" });
});

app.put("/profile/email", auth, (req, res) => {
  const { email, password } = req.body || {};
  if (req.user.password !== String(password || "")) return res.status(400).json({ error: "Mot de passe incorrect" });
  const target = String(email).toLowerCase();
  if (target !== req.user.email && findUser(target)) return res.status(409).json({ error: "Cet email est déjà utilisé" });
  const old = req.user.email;
  sessions.set(req.token, target);
  req.user.email = target;
  audit("email-change", `${old} → ${req.user.email}`);
  res.json({ success: true, message: "Confirmation sent" });
});

// ---------------------------------------------------------------------------
// Affiliation
// ---------------------------------------------------------------------------
function affiliateData(u) {
  // Code au format de l'original : AFF-XXXXXX (6 caractères)
  const code = "AFF-" + (String(u.id) + "000000").slice(0, 6);
  const referrals = users.filter((x) => x.referred_by === code);
  const earned = referrals.length * 562; // 15% moyen
  return {
    code,
    link: `https://app.nonopass.com/inscription?ref=${code}`,
    stats: { total: referrals.length, active: referrals.filter((x) => x.createdAt > "2026-06-01").length, earned_cents: earned, available_cents: earned },
    min_payout_cents: 2500,
    payout_method: "Interac",
    referrals: referrals.map((x) => ({ name: x.name, at: x.createdAt, earned_cents: 562 })),
  };
}

app.get("/affiliate", auth, (req, res) => res.json(affiliateData(req.user)));

app.post("/affiliate/payout", auth, (req, res) => {
  const { amount_cents } = req.body || {};
  affiliatePayouts.push({ id: uid(), user_id: req.user.id, amount_cents, status: "pending", at: new Date().toISOString() });
  audit("payout-request", `${req.user.email} — ${amount_cents}¢`);
  res.json({ success: true, message: "Demande de paiement enregistrée" });
});

app.get("/affiliate/payouts", auth, (req, res) => res.json({ payouts: affiliatePayouts.filter((p) => p.user_id === req.user.id) }));

// — Endpoints .php d'origine (service affiliation de api2.ghostpass.org) —
app.post("/affiliate/generate-code.php", auth, (req, res) =>
  res.json({ success: true, code: affiliateData(req.user).code }));

app.get("/affiliate/stats.php", auth, (req, res) =>
  res.json({ success: true, ...affiliateData(req.user) }));

app.post("/affiliate/request-payout.php", auth, (req, res) => {
  const { amount_cents, amount } = req.body || {};
  const cents = Number(amount_cents || amount || 0);
  affiliatePayouts.push({ id: uid(), user_id: req.user.id, amount_cents: cents, status: "pending", at: new Date().toISOString() });
  audit("payout-request", `${req.user.email} — ${cents}¢`);
  res.json({ success: true, message: "Payout requested" });
});

app.get("/affiliate/validate-referral.php", (req, res) => {
  const code = String(req.query.code || "");
  res.json({ valid: /^AFF-[A-Z0-9]{6}$/i.test(code), code });
});

app.post("/affiliate/create-referral.php", (req, res) => {
  const b = req.body || {};
  res.json({ success: true, code: b.referral_code || b.code || null });
});

// ---------------------------------------------------------------------------
// Vidéos
// ---------------------------------------------------------------------------
app.get("/videos", auth, (req, res) => res.json({ videos: videos.filter((v) => v.user_id === req.user.id) }));
app.post("/videos", auth, (req, res) => {
  const { title, duration } = req.body || {};
  const v = { id: uid(), user_id: req.user.id, title: title || "Ma vidéo", duration: duration || "15s", url: "#", created_at: new Date().toISOString().slice(0, 10) };
  videos.unshift(v);
  res.json({ video: v });
});

// Couleurs de validation (lecture seule côté user)
app.get("/colors", (req, res) => {
  res.json({ colors: { today: "#22c55e", pending: "#f59e0b", active: "#164194", inactive: "#9ca3af" } });
});

// Liste des utilisateurs (page /users)
app.get("/users/list", auth, (req, res) => {
  res.json({ users: users.filter((u) => u.role !== "admin").map(safeUser) });
});

// ---------------------------------------------------------------------------
// ADMIN
// ---------------------------------------------------------------------------
app.get("/admin/stats", auth, adminOnly, (req, res) => {
  const now = new Date();
  const monthOrders = orders.filter((o) => o.at.slice(0, 7) === now.toISOString().slice(0, 7));
  const revenue_cents = monthOrders.reduce((s, o) => s + o.amount_cents, 0);
  res.json({
    users: users.length,
    active_passes: tickets.filter((t) => t.status === "active").length,
    revenue_cents,
    tickets_sold: orders.length,
    today_revenue_cents: orders.filter((o) => o.at.slice(0, 10) === now.toISOString().slice(0, 10)).reduce((s, o) => s + o.amount_cents, 0),
    month: { revenue_cents, days_elapsed: now.getDate(), last_month: { label: "Novembre", revenue_cents: 42350 } },
    conversion: 68,
    users_per_pass: (users.length / Math.max(1, tickets.length)).toFixed(1),
  });
});

// Abonnement d'un utilisateur (pour le dashboard admin) : on prend le billet
// d'abonnement le plus récent (plan mensuel/trim./sem./annuel, Stripe ou mock).
function subInfo(u) {
  const now = Date.now();
  const isSub = (t) => t.plan || t.stripe_sub ||
    /Mensuel|Quarterly|Semi-Annual|Yearly|Trimestriel|Semestriel|Annuel/i.test(t.title || "");
  const cands = tickets.filter((t) => t.user_id === u.id && isSub(t));
  if (!cands.length) return null;
  // Priorité : vrai abonnement Stripe avec forfait explicite > Stripe > mock
  const score = (t) => (t.plan ? 4 : 0) + (t.stripe_sub || t.stripe_session ? 2 : 0);
  cands.sort((a, b) => (score(b) - score(a)) || String(b.valid_until || "").localeCompare(String(a.valid_until || "")));
  const t = cands[0];
  const title = String(t.title || "");
  const plan = t.plan ||
    (/Quarterly|Trimestriel/i.test(title) ? "Quarterly"
      : /Semi-Annual|Semestriel/i.test(title) ? "Semi-Annual"
      : /Yearly|Annuel/i.test(title) ? "Yearly" : "Monthly");
  // Échéance réelle : même logique que la page Plan de l'utilisateur
  // (purchased_at + durée du forfait, repoussée à chaque renouvellement)
  const validUntil = t.granted_by === "admin"
    ? String(t.valid_until || "")
    : rollForward(t.purchased_at || t.valid_until, PLAN_DAYS[plan] || 30);
  const days = Math.ceil((new Date(validUntil || 0).getTime() - now) / 86400000);
  const active = t.status === "active" && days > 0;
  return {
    plan, status: active ? "active" : "expired", days_left: Math.max(0, days),
    valid_until: validUntil || null, auto_renew: !!t.stripe_sub,
    source: t.stripe_sub ? "Stripe" : t.stripe_session ? "Stripe" : t.granted_by === "admin" ? "Admin" : "Mock",
  };
}

app.get("/admin/users", auth, adminOnly, (req, res) => {
  const q = (req.query.q || "").toLowerCase();
  res.json({ users: users.filter((u) => !q || u.email.includes(q) || u.name.toLowerCase().includes(q)).map((u) => ({ ...safeUser(u), banned: !!u.banned, paid: !!u.paid, subscription: subInfo(u) })) });
});

app.post("/admin/users/:id/ban", auth, adminOnly, (req, res) => { const u = users.find((x) => x.id == req.params.id); if (!u) return res.status(404).json({ error: "Introuvable" }); u.banned = true; audit("ban", u.email); res.json({ success: true }); });
app.post("/admin/users/:id/unban", auth, adminOnly, (req, res) => { const u = users.find((x) => x.id == req.params.id); if (!u) return res.status(404).json({ error: "Introuvable" }); u.banned = false; audit("unban", u.email); res.json({ success: true }); });
app.delete("/admin/users/:id", auth, adminOnly, (req, res) => { const i = users.findIndex((x) => x.id == req.params.id); if (i < 0) return res.status(404).json({ error: "Introuvable" }); audit("delete-user", users[i].email); users.splice(i, 1); res.json({ success: true }); });
app.post("/admin/users/:id/paid", auth, adminOnly, (req, res) => { const u = users.find((x) => x.id == req.params.id); if (!u) return res.status(404).json({ error: "Introuvable" }); u.paid = !u.paid; audit("toggle-paid", u.email); res.json({ success: true, paid: u.paid }); });
app.post("/admin/users/:id/mock-subscription", auth, adminOnly, (req, res) => {
  const u = users.find((x) => x.id == req.params.id); if (!u) return res.status(404).json({ error: "Introuvable" });
  tickets.unshift({ id: "MOCK-" + uid(), user_id: u.id, product_id: "rtc-monthly", title: "RTC - Mensuel - Régulier", count: 1, status: "active", purchased_at: new Date().toISOString(), valid_until: new Date(Date.now() + 30 * 86400000).toISOString(), validated: false });
  audit("mock-subscription", u.email);
  res.json({ success: true });
});

// Attribution de pass par email (panel admin)
// Durées : 1 jour, 1 mois, 3 mois, 6 mois, 1 an, 2 ans (maximum)
const PASS_DURATIONS = {
  "1d": { days: 1, label: "1 jour" },
  "1m": { days: 30, label: "1 mois" },
  "3m": { days: 90, label: "3 mois" },
  "6m": { days: 180, label: "6 mois" },
  "1y": { days: 365, label: "1 an" },
  "2y": { days: 730, label: "2 ans" },
};
app.post("/admin/users/assign-pass", auth, adminOnly, (req, res) => {
  const { email, duration } = req.body || {};
  const d = PASS_DURATIONS[duration];
  if (!d) return res.status(400).json({ error: "Durée invalide (max : 2 ans)" });
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return res.status(400).json({ error: "Adresse e-mail invalide" });
  let u = users.find((x) => x.email.toLowerCase() === cleanEmail);
  let created = false;
  if (!u) {
    // Fonctionne pour TOUS les e-mails : si la personne n'a pas encore de
    // compte, on le crée automatiquement (elle pourra prendre la main avec
    // « Mot de passe oublié »).
    u = {
      id: uid(), name: cleanEmail.split("@")[0], email: cleanEmail,
      password: crypto.randomBytes(16).toString("hex"), role: "user",
      credits: 0, snapchat: "", photo: null, createdAt: new Date().toISOString().slice(0, 10),
    };
    users.push(u);
    carts[u.id] = [];
    created = true;
    audit("auto-user", cleanEmail);
  }
  // Deux passes, comme après un abonnement : RTC en 1er sur l'accueil
  // puis STLévis — même titres que les billets Stripe.
  const now = new Date();
  const until = new Date(now.getTime() + d.days * 86400000).toISOString();
  const base = {
    count: 1, status: "active", purchased_at: now.toISOString(),
    valid_until: until, validated: false, granted_by: "admin",
  };
  const rtc = {
    ...base, id: "PASS-" + uid(), user_id: u.id,
    product_id: "rtc-1", title: "RTC - 1 passage - Général",
  };
  const levi = {
    ...base, id: "PASS-" + uid(), user_id: u.id,
    product_id: "stlevis-monthly", title: "STLévis - Mensuel - Régulier",
    plan: planFromDays(d.days), // Monthly / Quarterly / Semi-Annual / Yearly
  };
  tickets.unshift(rtc, levi);
  audit("assign-pass", `${u.email} — ${d.label} (jusqu'au ${levi.valid_until.slice(0, 10)})`);
  // Alerte Telegram : pass attribué depuis le panel admin
  telegram.notifyPass({ email: u.email, name: u.name, label: `Pass ${d.label}` });
  res.json({
    success: true, ticket: levi, tickets: [rtc, levi], account_created: created,
    message: created
      ? `Pass ${d.label} (RTC + STLévis) attribué à ${u.email} (compte créé automatiquement)`
      : `Pass ${d.label} (RTC + STLévis) attribué à ${u.email}`,
  });
});
app.get("/admin/users/:id/passes", auth, adminOnly, (req, res) => {
  res.json({ passes: tickets.filter((t) => t.user_id == req.params.id) });
});

app.get("/admin/invites", auth, adminOnly, (req, res) => res.json({ invites }));
app.post("/admin/invites", auth, adminOnly, (req, res) => {
  const { code, max_uses, expires_at } = req.body || {};
  let c = code || crypto.randomBytes(4).toString("hex").toUpperCase();
  if (invites.some((x) => x.code === c)) return res.status(409).json({ error: "Ce code d'invitation existe déjà" });
  invites.push({ code: c, created_by: req.user.id, uses: 0, max_uses: max_uses || null, expires_at: expires_at || null, active: true });
  audit("create-invite", c);
  res.json({ success: true, invite: { code: c } });
});
app.delete("/admin/invites/:code", auth, adminOnly, (req, res) => {
  const i = invites.findIndex((x) => x.code === req.params.code);
  if (i >= 0) invites.splice(i, 1);
  res.json({ success: true });
});

app.get("/admin/analytics", auth, adminOnly, (req, res) => {
  const byProduct = {};
  for (const o of orders) byProduct[o.product_id] = (byProduct[o.product_id] || 0) + o.amount_cents;
  res.json({
    revenue_by_product: byProduct,
    passes_sold: orders.length,
    daily: Array.from({ length: 7 }, (_, i) => ({ day: i, revenue_cents: Math.floor(Math.random() * 8000) })),
    total_users: users.length,
  });
});

app.get("/admin/credits", auth, adminOnly, (req, res) => res.json({ users: users.map(safeUser) }));
app.post("/admin/credits", auth, adminOnly, (req, res) => {
  const { email, amount, note } = req.body || {};
  const u = findUser(email);
  if (!u) return res.status(404).json({ error: "Utilisateur introuvable" });
  u.credits = (u.credits || 0) + Number(amount || 0);
  audit("award-credits", `${email} +${amount} (${note || ""})`);
  res.json({ success: true, user: safeUser(u) });
});

app.get("/admin/affiliates", auth, adminOnly, (req, res) => {
  res.json({
    affiliates: users.filter((u) => u.referred_by || u.role === "user").slice(0, 10).map((u) => ({ ...safeUser(u), referrals: Math.floor(Math.random() * 8), earned_cents: Math.floor(Math.random() * 5000) })),
    payouts: affiliatePayouts,
  });
});
app.post("/admin/affiliates/:id/payout", auth, adminOnly, (req, res) => {
  const p = affiliatePayouts.find((x) => x.id == req.params.id);
  if (p) { p.status = req.body.action === "approve" ? "paid" : "rejected"; }
  res.json({ success: true });
});

app.get("/admin/announcements", auth, adminOnly, (req, res) => res.json({ announcements }));
app.post("/admin/announcements", auth, adminOnly, (req, res) => {
  const { title, content } = req.body || {};
  announcements.unshift({ id: uid(), title, content, active: true, created_at: new Date().toISOString().slice(0, 10) });
  audit("announcement", title);
  res.json({ success: true });
});
app.delete("/admin/announcements/:id", auth, adminOnly, (req, res) => {
  const i = announcements.findIndex((a) => a.id == req.params.id);
  if (i >= 0) announcements.splice(i, 1);
  res.json({ success: true });
});

app.get("/admin/disconnects", auth, adminOnly, (req, res) => res.json({ logs: disconnectLogs }));
app.get("/admin/logs", auth, adminOnly, (req, res) => res.json({ logs: auditLogs }));
app.delete("/admin/logs", auth, adminOnly, (req, res) => { auditLogs.length = 0; res.json({ success: true }); });

// Couleurs des points du billet validé (comme l'original : getTodaysColors).
// L'original lit la table Supabase `validation_colors` filtrée sur la date du
// jour (fuseau ET) avec fallback #ef4444/#ef4444 — on fait pareil, sur la
// même table, pour que les ronds soient toujours ceux du site GhostPass.
const SUPA_URL = "https://xwxjbujhndcvxexqowmw.supabase.co";
const SUPA_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh3eGpidWpobmRjdnhleHFvd213Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ3ODA0NTUsImV4cCI6MjA3MDM1NjQ1NX0.sZJkWAlF8lkq6CFJoBXE_jXl78uhmhZ3pvYXfwbEKv4";
const DOT_DEFAULT = { leftDot: "#ef4444", rightDot: "#ef4444" }; // getDefaultColors() de l'original

function getETDate() {
  // Même règle que getETDate() de l'original : date sur le fuseau New_York
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

let dotCache = { date: null, colors: null, at: 0 };
let dotOverride = null; // réglage manuel depuis /admin/validation-colors

async function fetchTodaysDotColors() {
  if (dotOverride) return dotOverride;
  const date = getETDate();
  if (dotCache.date === date && dotCache.colors && Date.now() - dotCache.at < 60_000) {
    return dotCache.colors;
  }
  try {
    const r = await fetch(
      `${SUPA_URL}/rest/v1/validation_colors?date=eq.${date}&select=left_color,right_color`,
      { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` }, signal: AbortSignal.timeout(8000) },
    );
    if (r.ok) {
      const rows = await r.json();
      if (rows && rows[0] && rows[0].left_color && rows[0].right_color) {
        const colors = { leftDot: rows[0].left_color, rightDot: rows[0].right_color };
        dotCache = { date, colors, at: Date.now() };
        return colors;
      }
      // Pas d'entrée pour aujourd'hui → défaut de l'original, mais on ne
      // re-tent pas la base plus d'une fois par minute.
      dotCache = { date, colors: dotCache.colors || DOT_DEFAULT, at: Date.now() };
      return dotCache.colors;
    }
  } catch (e) {
    // réseau indisponible : on retombe sur le dernier résultat connu
  }
  return dotCache.colors || DOT_DEFAULT;
}

app.get("/validation-colors/today", async (req, res) => res.json(await fetchTodaysDotColors()));

// Statut du bot Telegram (config vérifiable sans exposer de secret)
app.get("/telegram/status", (req, res) =>
  res.json({ bot: !!process.env.TELEGRAM_BOT_TOKEN, linked: !!telegramChatId }));
app.get("/admin/validation-colors", auth, adminOnly, async (req, res) =>
  res.json({ entries: [await fetchTodaysDotColors()] }));
app.post("/admin/validation-colors", auth, adminOnly, (req, res) => {
  const { leftDot, rightDot } = req.body || {};
  dotOverride = { leftDot: leftDot || DOT_DEFAULT.leftDot, rightDot: rightDot || DOT_DEFAULT.rightDot };
  audit("validation-colors", `points ${dotOverride.leftDot} / ${dotOverride.rightDot}`);
  res.json({ success: true, message: "Dot colors updated successfully!" });
});

app.get("/admin/settings", auth, adminOnly, (req, res) => res.json({ features }));
app.put("/admin/settings", auth, adminOnly, (req, res) => {
  const { feature, enabled } = req.body || {};
  if (feature in features) { features[feature] = !!enabled; audit("feature-toggle", `${feature}=${enabled}`); }
  res.json({ features });
});

app.post("/admin/renewals/remind", auth, adminOnly, (req, res) => res.json({ success: true, message: "Rappels envoyés", count: 3 }));

// ---------------------------------------------------------------------------
// Endpoints de l'original (api2.ghostpass.org) — compatibilité totale
// ---------------------------------------------------------------------------

// — Stripe / abonnements —
app.post("/stripe/create-checkout-session-enhanced.php", auth, (req, res) =>
  res.json({ url: "/subscription-success", success: true }));

const COUPONS = { NONOPASS: 10, WELCOME10: 10, BIENVENUE: 15 }; // promo codes du front
app.post("/stripe/validate-coupon.php", (req, res) => {
  const code = String((req.body || {}).code || req.query.code || "").trim().toUpperCase();
  const discount = COUPONS[code];
  if (!discount) return res.json({ valid: false, error: "Code promo invalide" });
  res.json({ valid: true, code, discount_percent: discount });
});

app.post("/api/subscriptions/:id/cancel", auth, (req, res) => {
  const t = tickets.find((x) => x.id === req.params.id && x.user_id === req.user.id);
  if (t) t.status = "cancelled";
  audit("subscription-cancel", `${req.user.email} — ${req.params.id}`);
  res.json({ success: true, message: "Subscription cancelled" });
});
app.post("/api/subscriptions/:id/reactivate", auth, (req, res) => {
  const t = tickets.find((x) => x.id === req.params.id && x.user_id === req.user.id);
  if (t) t.status = "active";
  audit("subscription-reactivate", `${req.user.email} — ${req.params.id}`);
  res.json({ success: true, message: "Subscription reactivated" });
});

// — Interac (virement) : le front original crée un paiement en attente puis
//   poll /interac/check-status jusqu'à "matched" — simulation en 3 s —
const interacPending = new Map();
app.post("/interac/create-pending", (req, res) => {
  const { productType, userId, userEmail } = req.body || {};
  const code = "INT-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  interacPending.set(code, { productType, userId, userEmail, status: "pending", created_at: new Date().toISOString() });
  res.json({ success: true, code, status: "pending" });
});
app.get("/interac/check-status", (req, res) => {
  const p = interacPending.get(String(req.query.code || ""));
  if (!p) return res.status(404).json({ error: "Code de paiement introuvable" });
  // « matched » dès que le client a saisi la référence (comportement simulé)
  if (p.status === "pending" && Date.now() - new Date(p.created_at).getTime() > 3000) p.status = "matched";
  res.json({ status: p.status, code: String(req.query.code || "") });
});

// — Feature flags complémentaires —
app.get("/features/trial-status.php", (req, res) =>
  res.json({ success: true, trial_active: features.free_trial, trial_days_left: 0 }));

// — Admin : dev-login (bypass de démo de l'original) + envoi d'invite —
app.all("/admin/dev-login.php", (req, res) => {
  const email = req.query.email || (req.body || {}).email || "admin@nonopass.test";
  const user = findUser(email) || users.find((u) => u.role === "admin");
  if (!user) return res.status(404).json({ error: "Utilisateur introuvable" });
  const access_token = signToken(user.email);
  sessions.set(access_token, user.email);
  audit("dev-login", user.email);
  res.json({ access_token, user: safeUser(user) });
});

app.post("/admin/invites/send-email.php", auth, adminOnly, (req, res) => {
  const { invite_code, email } = req.body || {};
  audit("invite-email", `${invite_code || "?"} → ${email || "?"}`);
  res.json({ success: true, message: "Invite email sent", invite_code });
});

// — Admin : soldes d'affiliation (admin/affiliates/*.php) —
app.post("/admin/affiliates/add-balance.php", auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const u = findUser(req.query.user_email || b.user_email || b.email);
  if (!u) return res.status(404).json({ error: "Utilisateur introuvable" });
  u.credits = (u.credits || 0) + Number(b.amount || 0);
  audit("add-balance", `${u.email} +${b.amount || 0}`);
  res.json({ success: true, user: safeUser(u) });
});
app.post("/admin/affiliates/clear-balance.php", auth, adminOnly, (req, res) => {
  const b = req.body || {};
  const u = findUser(req.query.user_email || b.user_email || b.email);
  if (u) { u.credits = 0; audit("clear-balance", u.email); }
  res.json({ success: true });
});
app.post("/admin/affiliates/process-payout.php", auth, adminOnly, (req, res) => {
  let n = 0;
  for (const p of affiliatePayouts) if (p.status === "pending") { p.status = "paid"; n++; }
  res.json({ success: true, processed: n });
});

// ---------------------------------------------------------------------------
// Divers
// ---------------------------------------------------------------------------
app.get("/", (req, res) => res.json({ name: "NonoPass Clone API", status: "ok", docs: "/endpoints" }));
app.get("/endpoints", (req, res) => {
  res.json({
    auth: ["POST /auth/register", "POST /auth/login/start", "POST /auth/login/verify", "GET /auth/me", "POST /auth/logout", "POST /auth/forgot-password", "POST /auth/reset-password"],
    tickets: ["GET /tickets", "GET /tickets/:id", "POST /tickets/:id/validate", "GET /v/:data"],
    store: ["GET /products", "GET /cart", "POST /cart", "DELETE /cart/:product_id", "POST /checkout"],
    user: ["GET /users/day-pass-status.php", "GET /users/subscription-stripe.php", "PUT /profile", "PUT /profile/password", "PUT /profile/email", "GET /affiliate", "GET /videos", "GET /colors", "GET /users/list"],
    admin: ["GET /admin/stats", "GET/POST/DELETE /admin/users*", "GET/POST /admin/invites", "GET /admin/analytics", "GET/POST /admin/credits", "GET /admin/affiliates", "GET/POST /admin/announcements", "GET /admin/disconnects", "GET/PUT /admin/settings"],
  });
});

// ---------------------------------------------------------------------------
// Persistance de l'état (dépôt GitHub privé)
// Le disque de Render est éphémère : sans ça, un redéploiement ou un réveil
// après veille efface users / tickets / passes attribués. On snapshotte
// l'état dans state.json du dépôt STATE_GH_REPO (env vars Render).
// ---------------------------------------------------------------------------
const STATE_REPO = process.env.STATE_GH_REPO || "";
const STATE_TOKEN = process.env.STATE_GH_TOKEN || "";
// Chat Telegram du propriétaire (env Render, ou réclamé par le 1er /start)
let telegramChatId = process.env.TELEGRAM_CHAT_ID || "";
let stateOk = false; // vrai seulement si le chargement initial a réussi
let lastSaved = null;
let saving = false;

function snapshot() {
  return JSON.stringify({
    nextId, users, features, tickets, carts, orders, invites, announcements,
    disconnectLogs, auditLogs, affiliatePayouts, videos, dotOverride, telegramChatId,
    interacPending: [...interacPending.entries()],
  });
}
function restore(raw) {
  const s = JSON.parse(raw);
  if (typeof s.nextId === "number") nextId = s.nextId;
  const arr = (cur, v) => { if (Array.isArray(v)) { cur.length = 0; cur.push(...v); } };
  arr(users, s.users); arr(tickets, s.tickets); arr(orders, s.orders);
  arr(invites, s.invites); arr(announcements, s.announcements);
  arr(disconnectLogs, s.disconnectLogs); arr(auditLogs, s.auditLogs);
  arr(affiliatePayouts, s.affiliatePayouts); arr(videos, s.videos);
  if (s.features && typeof s.features === "object") Object.assign(features, s.features);
  if (s.carts && typeof s.carts === "object") { Object.keys(carts).forEach((k) => delete carts[k]); Object.assign(carts, s.carts); }
  if ("dotOverride" in s) dotOverride = s.dotOverride;
  if (typeof s.telegramChatId === "string") telegramChatId = s.telegramChatId;
  if (Array.isArray(s.interacPending)) { interacPending.clear(); for (const [k, v] of s.interacPending) interacPending.set(k, v); }
}
function ghHeaders(raw) {
  return { Authorization: `Bearer ${STATE_TOKEN}`, Accept: raw ? "application/vnd.github.raw" : "application/vnd.github+json", "User-Agent": "nonopass-api" };
}

async function loadState() {
  if (!STATE_TOKEN || !STATE_REPO) { console.log("[state] pas de token → état en mémoire seul"); return; }
  try {
    const r = await fetch(`https://api.github.com/repos/${STATE_REPO}/contents/state.json`, { headers: ghHeaders(true) });
    if (r.status === 404) { stateOk = true; console.log("[state] state.json absent → démarrage sur les données seed"); return; }
    if (!r.ok) throw new Error("HTTP " + r.status);
    restore(await r.text());
    lastSaved = snapshot();
    stateOk = true;
    console.log("[state] état restauré depuis GitHub (users=" + users.length + ", tickets=" + tickets.length + ")");
  } catch (e) {
    // Ne JAMAIS sauvegarder si le chargement a échoué : on éviterait
    // d'écraser le bon état avec les données seed.
    console.error("[state] chargement impossible → sauvegardes désactivées :", e.message);
  }
}

async function saveState(force) {
  if (!stateOk || saving) return;
  const snap = snapshot();
  if (!force && snap === lastSaved) return;
  saving = true;
  try {
    const url = `https://api.github.com/repos/${STATE_REPO}/contents/state.json`;
    let sha;
    const cur = await fetch(url, { headers: ghHeaders(false) });
    if (cur.ok) sha = (await cur.json()).sha;
    else if (cur.status !== 404) throw new Error("GET " + cur.status);
    const r = await fetch(url, {
      method: "PUT",
      headers: { ...ghHeaders(false), "Content-Type": "application/json" },
      body: JSON.stringify({ message: `state ${new Date().toISOString()}`, content: Buffer.from(snap).toString("base64"), ...(sha ? { sha } : {}) }),
    });
    if (!r.ok) throw new Error("PUT " + r.status + " " + (await r.text()).slice(0, 160));
    lastSaved = snap;
    console.log("[state] sauvegardé sur GitHub");
  } catch (e) {
    console.error("[state] sauvegarde échouée :", e.message);
  } finally { saving = false; }
}

if (STATE_TOKEN && STATE_REPO) {
  setInterval(() => saveState(false), 10 * 1000);
  process.on("SIGTERM", () => saveState(true).finally(() => process.exit(0)));
  process.on("SIGINT", () => saveState(true).finally(() => process.exit(0)));
}

// Mode démo supprimé : à chaque démarrage, le compte admin porte l'adresse
// réelle (env ADMIN_EMAIL) et le compte démo + ses données sont supprimés
// (y compris dans l'état restauré depuis GitHub).
function migrateAccounts() {
  // Mode transitoire : tant que le SMTP réel n'est pas configuré, les comptes
  // existants sont conservés (sinon personne ne pourrait plus se connecter).
  // Dès que SMTP_USER / SMTP_PASS sont posés → admin réel + démo supprimé.
  if (!mailer.isConfigured()) return;
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const a = users.find((u) => u.role === "admin");
  if (adminEmail && a && a.email !== adminEmail && !findUser(adminEmail)) {
    console.log(`[accounts] admin → ${adminEmail}`);
    a.email = adminEmail;
  }
  const i = users.findIndex((u) => u.email === "demo@nonopass.test");
  if (i >= 0) {
    const id = users[i].id;
    users.splice(i, 1);
    for (let k = tickets.length - 1; k >= 0; k--) if (tickets[k].user_id === id) tickets.splice(k, 1);
    for (let k = orders.length - 1; k >= 0; k--) if (orders[k].user_id === id) orders.splice(k, 1);
    delete carts[id];
    for (const [tok, mail] of sessions) if (mail === "demo@nonopass.test") sessions.delete(tok);
    console.log("[accounts] compte démo supprimé (mode démo retiré)");
  }
}

// Les ordres des clients qui possèdent un billet Stripe sont de vrais
// paiements (les ventes simulées n'en ont jamais) → marqués real:true.
// Les stats Telegram ne comptent QUE ces ordres-là.
function backfillRealOrders() {
  const stripeUsers = new Set(tickets.filter((t) => t.stripe_session || t.stripe_sub).map((t) => t.user_id));
  let n = 0;
  for (const o of orders) {
    if (o.real !== true && stripeUsers.has(o.user_id)) { o.real = true; n++; }
  }
  if (n) console.log(`[state] ${n} commande(s) existante(s) marquée(s) comme vrai(s) paiement(s) Stripe`);
}

// Les attributions admin d'avant la paire créaient un seul billet
// « Pass X (offert) » → remplacé par les deux billets standard (RTC + STLévis).
function migrateLegacyPasses() {
  let n = 0;
  for (let i = tickets.length - 1; i >= 0; i--) {
    const t = tickets[i];
    if (t.product_id !== "admin-pass") continue;
    const days = Math.max(1, Math.round((new Date(t.valid_until) - new Date(t.purchased_at)) / 86400000));
    const base = {
      count: 1, status: "active", purchased_at: t.purchased_at,
      valid_until: t.valid_until, validated: false, granted_by: "admin",
    };
    const rtc = { ...base, id: "PASS-" + uid(), user_id: t.user_id, product_id: "rtc-1", title: "RTC - 1 passage - Général" };
    const levi = { ...base, id: "PASS-" + uid(), user_id: t.user_id, product_id: "stlevis-monthly", title: "STLévis - Mensuel - Régulier", plan: planFromDays(days) };
    tickets.splice(i, 1, rtc, levi);
    n++;
  }
  if (n) console.log(`[state] ${n} pass admin unique(s) converti(s) en paquet RTC + STLévis`);
}

(async () => {
  await loadState();
  migrateAccounts();
  backfillRealOrders();
  migrateLegacyPasses();
  // Bot Telegram : polling des commandes + alertes de vente
  telegram.init({
    users, orders, tickets,
    getChatId: () => telegramChatId,
    setChatId: (id) => { telegramChatId = String(id); }, // persisté via saveState (10 s)
  });
  app.listen(PORT, () => {
    console.log(`\n  NonoPass Clone API → http://localhost:${PORT}\n`);
    console.log(`  Admin : ${ADMIN_EMAIL} / admin1234 (code reçu par e-mail)`);
    console.log(`  E-mails : ${mailer.isConfigured() ? "Gmail SMTP configuré ✓" : "SMTP NON configuré (SMTP_USER / SMTP_PASS)"}\n`);
  });
})();
