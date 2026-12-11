import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Gestion des utilisateurs */
export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Attribution de pass par e-mail
  const [passEmail, setPassEmail] = useState("");
  const [passDur, setPassDur] = useState("1m");
  const [assigning, setAssigning] = useState(false);

  const load = (query = "") => api.adminUsers(query).then((r) => setUsers(r.users)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  function flash(m) { setMsg(m); setError(""); setTimeout(() => setMsg(""), 3500); }

  async function act(fn, id, message) {
    setError("");
    try { await fn(id); await load(q); flash(message); } catch (e) { setError(e.message); }
  }

  async function assignPass(e) {
    e.preventDefault();
    setError(""); setMsg("");
    if (!passEmail.trim()) return setError("Entrez l'adresse e-mail de l'utilisateur");
    setAssigning(true);
    try {
      const r = await api.assignPass(passEmail.trim(), passDur);
      flash(r.message || "Pass attribué !");
      setPassEmail("");
      await load(q);
    } catch (err) { setError(err.message); }
    finally { setAssigning(false); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">User Management</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Search users, ban, delete accounts, and manage mock subscriptions.
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      {/* ---------- Attribution de pass par e-mail ---------- */}
      <div className="panel" style={{ marginBottom: 20 }}>
        <h3 style={{ marginTop: 0, marginBottom: 12, color: "var(--brand)" }}>Attribuer un pass</h3>
        <form onSubmit={assignPass} className="promo-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="email"
            value={passEmail}
            onChange={(e) => setPassEmail(e.target.value)}
            placeholder="adresse e-mail de l'utilisateur"
            style={{ flex: "1 1 220px", minWidth: 0 }}
          />
          <select value={passDur} onChange={(e) => setPassDur(e.target.value)} style={{ flex: "0 0 auto" }}>
            <option value="1d">1 jour</option>
            <option value="1m">1 mois</option>
            <option value="3m">3 mois</option>
            <option value="6m">6 mois</option>
            <option value="1y">1 an</option>
            <option value="2y">2 ans (max)</option>
          </select>
          <button className="btn" type="submit" disabled={assigning} style={{ flex: "0 0 auto" }}>
            {assigning ? "Attribution..." : "Attribuer le pass"}
          </button>
        </form>
        <p className="hint" style={{ marginBottom: 0 }}>
          Le pass devient actif immédiatement et apparaît sur le billet de l'utilisateur.
        </p>
      </div>

      <div className="search-box">
        <Icon.search />
        <input placeholder="Search users, ban, delete accounts..."
          value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value); }} />
      </div>

      {users.length === 0 && (
        <div className="panel center-p"><h3>No users found</h3><p>Try adjusting your search</p></div>
      )}

      {users.map((u) => (
        <div key={u.id} className="admin-user-card">
          <div className="admin-user-head">
            <div className="avatar-sm">{(u.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>
                {u.name} {u.banned && <span className="pill gray">Banned</span>} {u.paid && <span className="pill green">Déjà payé</span>}
                {u.subscription
                  ? <span className={`pill ${u.subscription.status === "active" ? "green" : "gray"}`}>
                      {u.subscription.plan}{u.subscription.auto_renew ? " · auto ✓" : ""}
                    </span>
                  : <span className="pill gray">Aucun abonnement</span>}
              </div>
              <div className="hint">
                {u.email} · Solde {((u.credits || 0) / 100).toFixed(2)}$
                {u.subscription && (
                  <> · {u.subscription.status === "active"
                    ? `abonnement actif jusqu'au ${String(u.subscription.valid_until).slice(0, 10)} (${u.subscription.days_left} j)`
                    : `abonnement expiré le ${String(u.subscription.valid_until || "").slice(0, 10)}`}
                    {" · "}{u.subscription.source}</>
                )}
              </div>
            </div>
          </div>
          <div className="admin-user-actions">
            {u.banned ? (
              <button className="btn-sm green" onClick={() => act(api.unbanUser, u.id, "Utilisateur débanni")}>
                <Icon.check /> Unban
              </button>
            ) : (
              <button className="btn-sm red" onClick={() => act(api.banUser, u.id, "Utilisateur banni")}>
                <Icon.alert /> Ban
              </button>
            )}
            <button className="btn-sm blue" onClick={() => act(api.togglePaid, u.id, "Statut mis à jour")}>
              <Icon.dollar /> {u.paid ? "Déjà payé ✓" : "Marquer payé"}
            </button>
            <button className="btn-sm gray" onClick={() => act(api.mockSub, u.id, "Subscription mock créée")}>
              <Icon.settings /> Mock
            </button>
            <button className="btn-sm red" onClick={() => {
              if (confirm(`Supprimer ${u.email} ?`)) act(api.deleteUser, u.id, "Utilisateur supprimé");
            }}>
              <Icon.trash /> Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
