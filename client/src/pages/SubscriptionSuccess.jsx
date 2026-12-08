import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { Icon } from "../components.jsx";

/**
 * /subscription-success — sans barres, carte centrée448px (relevé original)
 * Avec ?session_id= (retour de Stripe) : on vérifie le paiement puis on
 * ACTIVE le forfait / les billets choisis, et on les affiche.
 */
export function SubscriptionSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [status, setStatus] = useState(sessionId ? "loading" : "done");
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionId) return;
    let alive = true;
    api.confirmCheckout(sessionId)
      .then((r) => {
        if (!alive) return;
        setTickets(r.tickets || []);
        setStatus("done");
        // On vide le cache local : l'accueil affiche les nouveaux billets
        try { localStorage.removeItem("np_tickets"); } catch {}
      })
      .catch((e) => { if (alive) { setError(e.message || "Paiement non confirmé"); setStatus("error"); } });
    return () => { alive = false; };
  }, [sessionId]);

  if (status === "loading") {
    return (
      <div className="standalone success-page">
        <div className="success-card">
          <div className="spinner" />
          <p style={{ color: "#6b7280", marginTop: 16 }}>Vérification du paiement…</p>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="standalone success-page">
        <div className="success-card">
          <div className="success-icon" style={{ background: "#fee2e2", color: "#dc2626" }}>
            <Icon.circleX width={40} height={40} />
          </div>
          <h1>Paiement non confirmé</h1>
          <p>{error}</p>
          <a href="/store" className="success-home">Retour à la boutique</a>
        </div>
      </div>
    );
  }

  return (
    <div className="standalone success-page">
      <div className="success-card">
        <div className="success-icon">
          <Icon.checkBig width={40} height={40} />
        </div>
        <h1>Paiement confirmé</h1>
        <p>Votre paiement a été traité. Vos billets sont prêts.</p>
        {tickets.length > 0 && (
          <ul style={{ margin: "14px 0 0", padding: 0, listStyle: "none", textAlign: "left" }}>
            {tickets.map((t) => (
              <li
                key={t.id}
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "9px 12px", background: "#f5f7fb", borderRadius: 8,
                  marginBottom: 6, fontSize: 14, color: "#1f2937",
                }}
              >
                <span>{t.title}</span>
                <strong style={{ color: "var(--brand)" }}>×{t.count}</strong>
              </li>
            ))}
          </ul>
        )}
        <a href="/" className="success-home">Retour à l'accueil</a>
      </div>
    </div>
  );
}

/** /subscription-cancelled — sans barres, carte blanche + encadré info */
export function SubscriptionCancelled() {
  return (
    <div className="standalone cancelled-page">
      <div className="cancelled-card">
        <div className="cancelled-icon">
          <Icon.circleX width={32} height={32} />
        </div>
        <div className="cancelled-head">
          <h1>Paiement annulé</h1>
          <p>Aucun montant n'a été débité</p>
        </div>
        <div className="cancelled-info">
          <div className="cancelled-info-row">
            <Icon.info width={20} height={20} />
            <div>
              <p className="ci-title">Pas de souci !</p>
              <p className="ci-text">Vous pouvez réessayer quand vous voulez ou continuer à utiliser l'application.</p>
            </div>
          </div>
        </div>
        <div className="cancelled-actions">
          <Link to="/store" className="cbtn primary"><Icon.rotate /> Réessayer</Link>
          <Link to="/" className="cbtn"><Icon.back width={16} height={16} /> Retour à l'accueil</Link>
        </div>
        <div className="cancelled-help">
          Besoin d'aide ? <Link to="/more">Contactez-nous</Link>
        </div>
      </div>
    </div>
  );
}
