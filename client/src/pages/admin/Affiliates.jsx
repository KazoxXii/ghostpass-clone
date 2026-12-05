import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Error, Success } from "../../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

/** Gestion des affiliés et payouts */
export default function Affiliates() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = () => api.adminAffiliates().then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function act(id, action) {
    try {
      await api.payoutAction(id, action);
      await load(); setMsg(action === "approve" ? "Paiement approuvé" : "Paiement rejeté");
      setTimeout(() => setMsg(""), 2500);
    } catch (e) { setError(e.message); }
  }

  if (!data) return <div className="home"><div className="panel"><p>Loading...</p></div></div>;

  const pending = data.payouts.filter((p) => p.status === "pending");

  return (
    <div className="home">
      <h2 className="admin-h2">Gestion des Affiliés</h2>
      <p className="hint" style={{ marginBottom: 16 }}>Manage affiliates & payouts</p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      {pending.length > 0 && (
        <>
          <div className="section-label">À envoyer</div>
          {pending.map((p) => (
            <div key={p.id} className="list-row">
              <div>
                <strong>{money(p.amount_cents)}</strong>
                <div className="hint">Demande de paiement · {new Date(p.at).toLocaleDateString("fr-FR")}</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn-sm green" onClick={() => act(p.id, "approve")}><Icon.check /> Approuver</button>
                <button className="btn-sm red" onClick={() => act(p.id, "reject")}>✕ Rejeter</button>
              </div>
            </div>
          ))}
        </>
      )}

      <div className="panel">
        <h3><Icon.heart /> Liste des affiliés</h3>
        {data.affiliates.map((a) => (
          <div key={a.id} className="list-row">
            <div>
              <div style={{ fontWeight: 600 }}>{a.name}</div>
              <div className="hint">{a.email}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontWeight: 700, color: "#16a34a" }}>{money(a.earned_cents)}</div>
              <div className="hint">{a.referrals} parrainages</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
