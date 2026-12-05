import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Gestion des utilisateurs */
export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = (query = "") => api.adminUsers(query).then((r) => setUsers(r.users)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  function flash(m) { setMsg(m); setError(""); setTimeout(() => setMsg(""), 2500); }

  async function act(fn, id, message) {
    setError("");
    try { await fn(id); await load(q); flash(message); } catch (e) { setError(e.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">User Management</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Search users, ban, delete accounts, and manage mock subscriptions.
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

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
              </div>
              <div className="hint">{u.email} · Solde {((u.credits || 0) / 100).toFixed(2)}$</div>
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
