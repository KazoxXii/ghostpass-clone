import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Icon, Error } from "../components.jsx";

/**
 * Liens Stripe réel (Payment Links) du compte client, par forfait.
 * Le clic ouvre le paiement réel dans un nouvel onglet ; en parallèle,
 * le checkout simulé crée les 2 billets et mémorise le forfait
 * (Monthly / Quarterly / Semi-Annual) pour la démo.
 */
const STRIPE_LINKS = {
  monthly: "https://buy.stripe.com/7sY7sL3q17Rz0ip2kE7Zu00",
  quarterly: "https://buy.stripe.com/7sYfZh6Cd3Bje9f2kE7Zu01",
  semiannual: "https://buy.stripe.com/aFabJ16Cd3Bj1mt3oI7Zu02",
  yearly: "https://buy.stripe.com/4gM7sLaSt5Jr5CJ2kE7Zu03",
};

// Codes promo acceptés côté front
const PROMO_CODES = { NONOPASS: 10, WELCOME10: 10, BIENVENUE: 15 };

// Les forfaits d'abonnement (prix réels du compte Stripe, en CAD)
const PLANS = [
  {
    id: "monthly", name: "Monthly", price: 15, cycle: "/ mois",
    desc: "Accès illimité pendant 30 jours.",
    features: ["Validité 30 jours", "Tous les bus RTC", "Renouvellement automatique"],
  },
  {
    id: "quarterly", name: "Quarterly", price: 30, cycle: "/ 3 mois", badge: "SAVE 8%",
    desc: "Accès illimité pendant 3 mois.",
    features: ["Validité 90 jours", "Tous les bus RTC", "Économisez 8% vs Monthly"],
  },
  {
    id: "semiannual", name: "Semi-Annual", price: 60, cycle: "/ 6 mois", badge: "RECOMMENDED", popular: true,
    desc: "Accès illimité pendant 6 mois — le meilleur rapport qualité/prix.",
    features: ["Validité 180 jours", "Tous les bus RTC", "Le meilleur choix"],
  },
  {
    id: "yearly", name: "Yearly", price: 100, cycle: "/ an", badge: "SAVE 44%",
    desc: "Accès illimité pendant 1 an — le prix le plus bas par mois.",
    features: ["Validité 365 jours", "Tous les bus RTC", "Économisez 44% vs Monthly"],
  },
];

/** Boutique : forfaits + abonnements */
export default function Store() {
  const [tab, setTab] = useState("general");
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [paying, setPaying] = useState("");
  const navigate = useNavigate();

  function applyPromo() {
    setError(""); setMsg("");
    const key = code.trim().toUpperCase();
    if (!key) return setError("Entrez un code promo");
    const pct = PROMO_CODES[key];
    if (!pct) return setError("Code promo invalide ou expiré");
    setApplied({ code: key, pct });
    setMsg(`Code ${key} appliqué : -${pct}%`);
  }

  function clearPromo() {
    setApplied(null); setCode(""); setMsg("");
  }

  async function buy(plan) {
    setError(""); setMsg("");
    setPaying(plan.id);
    // 1) Vrai paiement Stripe : redirection vers la page Stripe, puis retour
    //    sur /subscription-success qui ACTIVE le forfait choisi
    try {
      const r = await api.createPlanCheckout(plan.id);
      if (r && r.url) { window.location.href = r.url; return; }
    } catch {
      // Stripe non configuré côté serveur → parcours de repli ci-dessous
    }
    try {
      // 2) Repli : lien Stripe direct (nouvel onglet) + activation démo
      const link = STRIPE_LINKS[plan.id];
      if (link) window.open(`${link}?client_reference_id=${plan.id}`, "_blank", "noopener");
      await api.subscribe(plan.id);
      setMsg("Paiement Stripe ouvert — vos 2 billets sont prêts !");
      setTimeout(() => navigate("/subscription-success"), 900);
    } catch (e) {
      setError(e.message);
      setPaying("");
    }
  }

  return (
    <div className="home store-page">
      <Error>{error}</Error>
      {msg && <div className="success">{msg}</div>}

      {/* Sélecteur de catégorie (sticky) */}
      <div className="store-tabs">
        <button
          className={`store-tab ${tab === "general" ? "active" : ""}`}
          onClick={() => setTab("general")}
        >RTC - Général</button>
        <button
          className={`store-tab ${tab === "subs" ? "active" : ""}`}
          onClick={() => setTab("subs")}
        >RTC - Abonnements</button>
      </div>

      {/* ---------- Forfaits d'abonnement ---------- */}
      <div className="section-title">Abonnements</div>
      {PLANS.map((p) => (
        <div key={p.id} className={`plan-card ${p.popular ? "popular" : ""}`}>
          {p.badge && (
            <span className={`plan-badge ${p.popular ? "gold" : ""}`}>{p.badge}</span>
          )}
          <div className="plan-head">
            <div>
              <div className="plan-name">{p.name}</div>
              <div className="plan-desc">{p.desc}</div>
            </div>
            <div className="plan-price">
              <span className="plan-amount">${p.price}</span>
              <span className="plan-cycle">{p.cycle}</span>
            </div>
          </div>
          <ul className="product-features">
            {p.features.map((f, i) => (
              <li key={i}><Icon.check className="feat-icon" /> {f}</li>
            ))}
          </ul>
          <button
            className="btn plan-btn"
            disabled={!!paying}
            onClick={() => buy(p)}
          >
            {paying === p.id ? "Traitement..." : `Choisir ${p.name}`}
          </button>
        </div>
      ))}

      {/* ---------- Promo code ---------- */}
      <div className="promo-box">
        <div className="promo-label">Promo Code</div>
        <div className="promo-row">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="NONOPASS"
            disabled={!!applied}
          />
          {applied ? (
            <button className="btn-outline promo-btn" onClick={clearPromo}>Retirer</button>
          ) : (
            <button className="btn-outline promo-btn" onClick={applyPromo}>Apply</button>
          )}
        </div>
        {applied && (
          <p className="promo-ok">
            <Icon.check /> {applied.code} : -{applied.pct}% sur votre commande
          </p>
        )}
      </div>

      {/* Modale détail produit retirée : la boutique ne vend plus les billets */}
    </div>
  );
}
