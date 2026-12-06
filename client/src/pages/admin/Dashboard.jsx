import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { Icon } from "../../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminStats().then(setS).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="home"><div className="error">{error}</div></div>;
  if (!s) return <div className="home"><div className="panel"><p>Verifying admin access...</p></div></div>;

  const projection = Math.round(s.month.revenue_cents / Math.max(1, s.month.days_elapsed) * 30);

  return (
    <div className="home">
      <h2 className="admin-h2">Admin Dashboard</h2>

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
