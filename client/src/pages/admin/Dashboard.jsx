import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { Icon } from "../../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");

  // Recherche d'un client par e-mail → abonnement
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    api.adminStats().then(setS).catch((e) => setError(e.message));
  }, []);

  async function search(e) {
    e.preventDefault();
    if (!q.trim()) { setResults([]); return; }
    setSearching(true);
    setError("");
    try {
      const r = await api.adminUsers(q.trim());
      setResults(r.users);
    } catch (err) { setError(err.message); }
    finally { setSearching(false); }
  }

  if (error) return <div className="home"><div className="error">{error}</div></div>;
  if (!s) return <div className="home"><div className="panel"><p>Verifying admin access...</p></div></div>;

  const projection = Math.round(s.month.revenue_cents / Math.max(1, s.month.days_elapsed) * 30);

  return (
    <div className="home">
      <h2 className="admin-h2">Admin Dashboard</h2>

      {/* ---------- Recherche client : quel abonnement ? ---------- */}
      <div className="panel">
        <h3 style={{ marginTop: 0 }}><Icon.search /> Recherche d'abonnement</h3>
        <form onSubmit={search} className="promo-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="adresse e-mail du client"
            style={{ flex: "1 1 240px", minWidth: 0 }}
          />
          <button className="btn" type="submit" disabled={searching} style={{ flex: "0 0 auto" }}>
            {searching ? "Recherche..." : "Rechercher"}
          </button>
        </form>
        {results && results.length === 0 && (
          <p className="hint" style={{ marginBottom: 0 }}>Aucun utilisateur trouvé pour « {q} ».</p>
        )}
        {results && results.map((u) => (
          <div key={u.id} className="admin-user-card" style={{ marginTop: 12 }}>
            <div className="admin-user-head">
              <div className="avatar-sm">{(u.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>
                  {u.name} {u.banned && <span className="pill gray">Banned</span>} {u.paid && <span className="pill green">Déjà payé</span>}
                  {u.subscription && (
                    <span className={`pill ${u.subscription.status === "active" ? "green" : "gray"}`}>
                      {u.subscription.plan}{u.subscription.auto_renew ? " · auto ✓" : ""}
                    </span>
                  )}
                  {!u.subscription && <span className="pill gray">Aucun abonnement</span>}
                </div>
                <div className="hint">
                  {u.email}
                  {u.subscription && (
                    <> · {u.subscription.status === "active"
                      ? `actif — fin le ${String(u.subscription.valid_until).slice(0, 10)} (${u.subscription.days_left} j)`
                      : `expiré le ${String(u.subscription.valid_until || "").slice(0, 10)}`}
                      {" · source : "}{u.subscription.source}</>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="stat-grid">
        <div className="stat-box"><div className="stat-label">Utilisateurs</div><div className="stat-value">{s.users}</div></div>
        <div className="stat-box"><div className="stat-label">Passes actives</div><div className="stat-value">{s.active_passes}</div></div>
        <div className="stat-box"><div className="stat-label">Revenu (mois)</div><div className="stat-value green">{money(s.revenue_cents)}</div></div>
      </div>
      <div className="stat-grid">
        <div className="stat-box"><div className="stat-label">Aujourd'hui</div><div className="stat-value">{money(s.today_revenue_cents)}</div></div>
        <div className="stat-box"><div className="stat-label">Billets vendus</div><div className="stat-value">{s.tickets_sold}</div></div>
        <div className="stat-box"><div className="stat-label">Conversion</div><div className="stat-value">{s.conversion}%</div></div>
      </div>

      {/* Projection */}
      <div className="panel">
        <h3><Icon.chart /> Expirations & revenu quotidien</h3>
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ flex: 1, padding: 12, background: "#f9fafb", borderRadius: 8 }}>
            <div className="hint">{s.month.days_elapsed} premiers jours</div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{money(s.month.revenue_cents)}</div>
            <div className="hint">au rythme actuel</div>
          </div>
          <div style={{ flex: 1, padding: 12, background: "#f9fafb", borderRadius: 8 }}>
            <div className="hint">Projection fin de mois</div>
            <div style={{ fontWeight: 800, fontSize: 18, color: "var(--brand)" }}>{money(projection)}</div>
            <div className="hint">estimation</div>
          </div>
          <div style={{ flex: 1, padding: 12, background: "#f9fafb", borderRadius: 8 }}>
            <div className="hint">{s.month.last_month.label}</div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{money(s.month.last_month.revenue_cents)}</div>
            <div className="hint">mois complet</div>
          </div>
        </div>
        <p className="hint" style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #e5e7eb" }}>
          Le gros chiffre est exact : c'est la somme des passes payées ce mois-ci.
        </p>
      </div>

      <div className="panel">
        <h3><Icon.users /> Users per pass</h3>
        <p style={{ fontSize: 24, fontWeight: 800, color: "var(--brand)" }}>{s.users_per_pass}</p>
        <p className="hint">utilisateurs par billet vendu</p>
      </div>

      {/* Accès rapides */}
      <div className="section-label">Admin Tools</div>
      <div className="tile-grid">
        <Link to="/admin/users" className="tile"><span className="tile-icon"><Icon.users /></span><span>Manage Users</span></Link>
        <Link to="/admin/invites" className="tile"><span className="tile-icon"><Icon.invite /></span><span>Invites</span></Link>
        <Link to="/admin/analytics" className="tile"><span className="tile-icon"><Icon.chart /></span><span>Analytics</span></Link>
      </div>
      <div className="tile-grid">
        <Link to="/admin/credits" className="tile"><span className="tile-icon"><Icon.dollar /></span><span>Credits</span></Link>
        <Link to="/admin/settings" className="tile"><span className="tile-icon"><Icon.settings /></span><span>Settings</span></Link>
        <Link to="/admin/announcements" className="tile"><span className="tile-icon"><Icon.megaphone /></span><span>Annonces</span></Link>
      </div>
    </div>
  );
}
