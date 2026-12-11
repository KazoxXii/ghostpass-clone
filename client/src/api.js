// Client API — tous les endpoints du clone
// Préfixe /api : le proxy Vite retire le préfixe avant d'envoyer à localhost:4000
// En production (Vercel), VITE_API_URL pointe vers l'API déployée (ex: Render)
const P = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const res = await fetch(P + path, {
    ...options,
    // headers APRÈS ...options : conserve Content-Type tout en ajoutant l'Authorization
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || "Erreur réseau");
  return data;
}
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("np_token") || ""}` });

export const api = {
  // --- Feature flags ---
  checkFeature: (f) => request(`/features/check.php?feature=${encodeURIComponent(f)}`),

  // --- Auth ---
  // Connexion : le serveur envoie le code à6 chiffres par e-mail (automatique)
  loginStart: (email, password) =>
    request("/auth/login/start", { method: "POST", body: JSON.stringify({ email, password }) }),
  loginResend: (pendingToken) =>
    request("/auth/login/resend", { method: "POST", body: JSON.stringify({ pendingToken }) }),
  loginVerify: (pendingToken, code) =>
    request("/auth/login/verify", { method: "POST", body: JSON.stringify({ pendingToken, code }) }),
  register: (name, email, password, invite_code, referral_code) =>
    request("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password, invite_code, referral_code }) }),
  me: () => request("/auth/me", { headers: auth() }),
  logout: () => request("/auth/logout", { method: "POST", headers: auth() }),
  forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => request("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),

  // --- Tickets ---
  tickets: () => request("/tickets", { headers: auth() }),
  ticket: (id) => request(`/tickets/${id}`, { headers: auth() }),
  validateTicket: (id) => request(`/tickets/${id}/validate`, { method: "POST", headers: auth() }),
  validateLink: (data) => request(`/v/${encodeURIComponent(data)}`),

  // --- Boutique / Panier ---
  products: () => request("/products"),
  cart: () => request("/cart", { headers: auth() }),
  addToCart: (product_id, qty = 1) => request("/cart", { method: "POST", headers: auth(), body: JSON.stringify({ product_id, qty }) }),
  removeFromCart: (product_id) => request(`/cart/${product_id}`, { method: "DELETE", headers: auth() }),
  clearCart: () => request("/cart", { method: "DELETE", headers: auth() }),
  checkout: () => request("/checkout", { method: "POST", headers: auth() }),

  // --- Pass / Abonnement ---
  dayPassStatus: () => request("/users/day-pass-status.php", { headers: auth() }),
  dayPassStatusEmail: (email) => request(`/users/day-pass-status.php?userEmail=${encodeURIComponent(email)}`),
  subscription: () => request("/users/subscription-stripe.php", { headers: auth() }),
  createCheckout: () => request("/stripe/create-checkout-session.php", { method: "POST", headers: auth() }),
  subscribe: (plan) => request("/stripe/subscribe", { method: "POST", headers: auth(), body: JSON.stringify({ plan }) }),
  // Paiement Stripe réel : session Checkout → retour /subscription-success
  // qui confirme et ACTIVE le forfait choisi
  createPlanCheckout: (plan) => request("/stripe/create-checkout-session", { method: "POST", headers: auth(), body: JSON.stringify({ plan }) }),
  createCartCheckout: () => request("/stripe/create-checkout-session", { method: "POST", headers: auth(), body: JSON.stringify({ kind: "cart" }) }),
  confirmCheckout: (session_id) => request("/stripe/confirm", { method: "POST", headers: auth(), body: JSON.stringify({ session_id }) }),

  // --- Profil ---
  updateProfile: (d) => request("/profile", { method: "PUT", headers: auth(), body: JSON.stringify(d) }),
  updatePhoto: (initials) => request("/profile/photo", { method: "POST", headers: auth(), body: JSON.stringify({ initials }) }),
  updatePassword: (current, password) => request("/profile/password", { method: "PUT", headers: auth(), body: JSON.stringify({ current, password }) }),
  updateEmail: (email, password) => request("/profile/email", { method: "PUT", headers: auth(), body: JSON.stringify({ email, password }) }),

  // --- Affiliation ---
  affiliate: () => request("/affiliate", { headers: auth() }),
  payout: (amount_cents) => request("/affiliate/payout", { method: "POST", headers: auth(), body: JSON.stringify({ amount_cents }) }),
  payouts: () => request("/affiliate/payouts", { headers: auth() }),

  // --- Vidéos / Couleurs / Users ---
  videos: () => request("/videos", { headers: auth() }),
  createVideo: (title, duration) => request("/videos", { method: "POST", headers: auth(), body: JSON.stringify({ title, duration }) }),
  colors: () => request("/colors"),
  todaysColors: () => request("/validation-colors/today"),
  // Points de validation : cache local → les deux ronds s'affichent
  // immédiatement avec les couleurs du jour, puis se rafraîchissent
  // en arrière-plan (plus d'attente à l'ouverture du billet)
  todaysColorsCached() {
    const cached = readDotColors();
    const fallback = cached || { leftDot: "#ef4444", rightDot: "#ef4444" };
    const fresh = request("/validation-colors/today")
      .then((c) => {
        if (c && c.leftDot) {
          try {
            localStorage.setItem("np_dot_colors", JSON.stringify({ ...c, at: Date.now() }));
          } catch {}
          return c;
        }
        return fallback;
      })
      .catch(() => fallback);
    return { cached, fresh };
  },
  usersList: () => request("/users/list", { headers: auth() }),

  // --- Admin ---
  adminStats: () => request("/admin/stats", { headers: auth() }),
  adminUsers: (q = "") => request(`/admin/users?q=${encodeURIComponent(q)}`, { headers: auth() }),
  banUser: (id) => request(`/admin/users/${id}/ban`, { method: "POST", headers: auth() }),
  unbanUser: (id) => request(`/admin/users/${id}/unban`, { method: "POST", headers: auth() }),
  deleteUser: (id) => request(`/admin/users/${id}`, { method: "DELETE", headers: auth() }),
  togglePaid: (id) => request(`/admin/users/${id}/paid`, { method: "POST", headers: auth() }),
  mockSub: (id) => request(`/admin/users/${id}/mock-subscription`, { method: "POST", headers: auth() }),
  assignPass: (email, duration) => request(`/admin/users/assign-pass`, { method: "POST", headers: auth(), body: JSON.stringify({ email, duration }) }),
  userPasses: (id) => request(`/admin/users/${id}/passes`, { headers: auth() }),
  adminInvites: () => request("/admin/invites", { headers: auth() }),
  createInvite: (d) => request("/admin/invites", { method: "POST", headers: auth(), body: JSON.stringify(d) }),
  deleteInvite: (code) => request(`/admin/invites/${code}`, { method: "DELETE", headers: auth() }),
  adminAnalytics: () => request("/admin/analytics", { headers: auth() }),
  adminCredits: () => request("/admin/credits", { headers: auth() }),
  awardCredits: (d) => request("/admin/credits", { method: "POST", headers: auth(), body: JSON.stringify(d) }),
  adminAffiliates: () => request("/admin/affiliates", { headers: auth() }),
  payoutAction: (id, action) => request(`/admin/affiliates/${id}/payout`, { method: "POST", headers: auth(), body: JSON.stringify({ action }) }),
  adminAnnouncements: () => request("/admin/announcements", { headers: auth() }),
  createAnnouncement: (d) => request("/admin/announcements", { method: "POST", headers: auth(), body: JSON.stringify(d) }),
  deleteAnnouncement: (id) => request(`/admin/announcements/${id}`, { method: "DELETE", headers: auth() }),
  adminDisconnects: () => request("/admin/disconnects", { headers: auth() }),
  adminLogs: () => request("/admin/logs", { headers: auth() }),
  clearLogs: () => request("/admin/logs", { method: "DELETE", headers: auth() }),
  adminValidationColors: () => request("/admin/validation-colors", { headers: auth() }),
  saveValidationColors: (d) => request("/admin/validation-colors", { method: "POST", headers: auth(), body: JSON.stringify(d) }),
  adminSettings: () => request("/admin/settings", { headers: auth() }),
  toggleSetting: (feature, enabled) => request("/admin/settings", { method: "PUT", headers: auth(), body: JSON.stringify({ feature, enabled }) }),
  sendReminders: () => request("/admin/renewals/remind", { method: "POST", headers: auth() }),
};

// --- Session ---
export const session = {
  get() { try { return JSON.parse(localStorage.getItem("np_session") || "null"); } catch { return null; } },
  set(data, token) {
    localStorage.setItem("np_session", JSON.stringify(data));
    if (token) localStorage.setItem("np_token", token);
  },
  clear() {
    localStorage.removeItem("np_session");
    localStorage.removeItem("np_token");
    localStorage.removeItem("np_device_token");
  },
};
// (l'appareil de confiance a été supprimé : un code est envoyé par e-mail à
// CHAQUE connexion)

// --- Cache local : affichage instantané + rafraîchissement en arrière-plan ---
/** Couleurs des deux ronds du jour (valables 12 h, changent 1×/jour) */
export function readDotColors() {
  try {
    const raw = localStorage.getItem("np_dot_colors");
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (c && c.leftDot && Date.now() - (c.at || 0) < 12 * 3600 * 1000) return c;
  } catch {}
  return null;
}

/** Petit key/value JSON en localStorage (billets, abonnement…) */
export const store = {
  read(key) { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
