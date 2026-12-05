import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Icon, Button, Error, Success } from "../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

/** Programme d'affiliation */
export default function Affiliate() {
  const [data, setData] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [showPayout, setShowPayout] = useState(false);
  const [amount, setAmount] = useState("");

  useEffect(() => {
    api.affiliate().then(setData).catch((e) => setError(e.message));
    api.payouts().then((r) => setPayouts(r.payouts)).catch(() => {});
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(data.link);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function requestPayout(e) {
    e.preventDefault(); setError("");
    try {
      await api.payout(Math.round(parseFloat(amount) * 100));
      const r = await api.payouts(); setPayouts(r.payouts);
      setShowPayout(false); setAmount(""); setMsg("Demande de paiement enregistrée");
    } catch (err) { setError(err.message); }
  }

  if (!data) return <div className="home"><div className="panel"><p>Chargement...</p></div></div>;

  return (
    <div className="home">
      <Error>{error}</Error>
      <Success>{msg}</Success>

      <div className="pass-card" style={{ textAlign: "center" }}>
        <p className="label">Programme de parrainage et paiements</p>
        <p className="name" style={{ fontSize: 22 }}>Partagez et gagnez 15%</p>
        <p style={{ opacity: 0.85, fontSize: 14, margin: 0 }}>sur chaque achat</p>
      </div>

      {/* Stats */}
      <div className="stat-grid">
        <Stat label="Parrainages" value={data.stats.total} />
        <Stat label="Affiliés actifs" value={data.stats.active} />
        <Stat label="Total gagné" value={money(data.stats.earned_cents)} />
      </div>
      <div className="stat-grid">
        <Stat label="Disponible (retirable)" value={money(data.stats.available_cents)} green />
        <Stat label="Prêt pour le retrait" value={money(data.stats.available_cents)} />
        <Stat label="Tous les temps" value={money(data.stats.earned_cents)} />
      </div>

      {/* Lien */}
      <div className="panel">
        <h3>Votre lien de parrainage</h3>
        <div className="copy-box">
          <span className="copy-url">{data.link}</span>
          <button className="btn-outline" onClick={copy}>
            <Icon.copy /> {copied ? "Copié !" : "Copier"}
          </button>
        </div>
        <p className="hint">Partagez votre lien unique avec vos amis. Ils doivent s'inscrire en utilisant ce lien.</p>
      </div>

      {/* Retrait */}
      <div className="panel">
        <h3>Solde de l'affilié</h3>
        <p>Disponible : <strong style={{ color: "#164194" }}>{money(data.stats.available_cents)}</strong></p>
        <Button onClick={() => setShowPayout(true)} disabled={data.stats.available_cents <= 0}>
          <Icon.dollar /> Retirer
        </Button>
        <p className="hint" style={{ marginTop: 10 }}>
          Pour retirer vos gains, contactez l'admin sur Snapchat avec votre nom d'utilisateur.
        </p>
      </div>

      {/* Historique */}
      <div className="panel">
        <h3>Parrainages récents</h3>
        {data.referrals.length === 0 ? (
          <p>Aucun parrainage pour l'instant. Partagez votre lien !</p>
        ) : (
          data.referrals.map((r, i) => (
            <div key={i} className="list-row">
              <div>
                <div style={{ fontWeight: 600 }}>{r.name}</div>
                <div className="hint">{r.at}</div>
              </div>
              <div style={{ color: "#16a34a", fontWeight: 700 }}>+{money(r.earned_cents)}</div>
            </div>
          ))
        )}
      </div>

      {/* Demandes */}
      <div className="panel">
        <h3>Demandes de paiement</h3>
        {payouts.length === 0 ? (
          <p>Aucune demande de paiement</p>
        ) : (
          payouts.map((p) => (
            <div key={p.id} className="list-row">
              <div>{money(p.amount_cents)}</div>
              <span className={`pill ${p.status === "paid" ? "green" : p.status === "rejected" ? "gray" : "blue"}`}>
                {p.status === "paid" ? "Déjà payé" : p.status === "rejected" ? "Rejeté" : "En attente"}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Modale retrait */}
      {showPayout && (
        <div className="modal-backdrop" onClick={() => setShowPayout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPayout(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Montant à retirer</h3>
            <form onSubmit={requestPayout}>
              <div className="field">
                <label>Montant (CAD)</label>
                <div className="input-wrap">
                  <input type="number" step="0.01" min="1" value={amount}
                    onChange={(e) => setAmount(e.target.value)} required autoFocus placeholder="0.00" />
                </div>
              </div>
              <Button type="submit"><Icon.dollar /> Envoyer la demande</Button>
            </form>
            <p className="hint" style={{ marginTop: 10 }}>
              L'admin vous contactera sur Snapchat pour finaliser le paiement.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, green }) {
  return (
    <div className="stat-box">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={green ? { color: "#16a34a" } : {}}>{value}</div>
    </div>
  );
}
