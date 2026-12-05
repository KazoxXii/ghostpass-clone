import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useCart } from "../state.jsx";
import { Icon, Error, Success } from "../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

/**
 * Lien Stripe réel du compte client.
 * Vide = checkout simulé (le paiement seed les 2 billets sur l'accueil).
 * Ex : "https://buy.stripe.com/xxxxx"
 */
const STRIPE_LINK = "";

// Codes promo acceptés côté front
const PROMO_CODES = { NONOPASS: 10, WELCOME10: 10, BIENVENUE: 15 };

// Les 3 forfaits d'abonnement (spécification client)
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
];

const DESC = {
  day_pass: "Billet numérique, validé à bord en un scan.",
  subscription: "Abonnement avec renouvellement automatique.",
};

/** Boutique : forfaits + abonnements */
export default function Store() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState("general");
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState("");
  const { refresh } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    api.products()
      .then((r) => setProducts(r.products))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function add(p) {
    setError(""); setMsg("");
    try {
      await api.addToCart(p.id);
      await refresh();
      setMsg(`${p.title} ajouté au panier !`);
      setSelected(null);
      setTimeout(() => setMsg(""), 2500);
    } catch (e) { setError(e.message); }
  }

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
    if (STRIPE_LINK) {
      // Paiement réel : redirection vers Stripe
      window.location.href =
        `${STRIPE_LINK}?client_reference_id=${plan.id}&prefilled_email=${encodeURIComponent("")}`;
      return;
    }
    setPaying(plan.id);
    try {
      // Checkout simulé : 2 billets ajoutés sur l'accueil
      await api.subscribe();
      setMsg("Paiement confirmé — vos 2 billets sont prêts !");
      setTimeout(() => navigate("/subscription-success"), 900);
    } catch (e) {
      setError(e.message);
      setPaying("");
    }
  }

  if (loading) return <div className="home"><div className="panel"><p>Chargement...</p></div></div>;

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

      {/* ---------- Billets (catalogue) ---------- */}
      <div className="section-title">Billets</div>
      {products.map((p) => (
        <div key={p.id} className="product-card store-product" onClick={() => setSelected(p)}>
          <div className="product-head">
            <div className="product-info">
              <div className="product-title">{p.title}</div>
              <div className="product-duration">{p.duration}</div>
            </div>
            <div className="product-price">{money(p.price_cents)}</div>
            <button
              className="product-info-btn"
              aria-label="Détails"
              onClick={(e) => { e.stopPropagation(); setSelected(p); }}
            >
              <Icon.info />
            </button>
          </div>
        </div>
      ))}

      {/* Modale détail produit */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal store-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close store-modal-x" onClick={() => setSelected(null)}>✕</button>
            <div className="store-modal-title">{selected.title}</div>
            <div className="store-modal-price">{money(selected.price_cents)}</div>
            <div className="store-modal-dur">{selected.duration}</div>
            <p className="store-modal-desc">
              {DESC[selected.type] || "Billet numérique NonoPass."}
            </p>
            <ul className="store-modal-feats">
              {(selected.features || []).slice(0, 3).map((f, i) => (
                <li key={i}><Icon.check className="feat-icon" /> {f}</li>
              ))}
            </ul>
            <button className="btn store-modal-cta" onClick={() => add(selected)}>
              Add to cart
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
