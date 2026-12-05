import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon } from "../../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default function Analytics() {
  const [a, setA] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminAnalytics().then(setA).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="home"><div className="error">{error}</div></div>;
  if (!a) return <div className="home"><div className="panel"><p>Loading...</p></div></div>;

  const max = Math.max(1, ...a.daily.map((d) => d.revenue_cents));

  return (
    <div className="home">
      <h2 className="admin-h2">Analytics</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Quatre façons de lire la même activité. Chacune répond à une question différente.
      </p>

      <div className="stat-grid">
        <div className="stat-box"><div className="stat-label">Revenu total</div><div className="stat-value green">{money(Object.values(a.revenue_by_product).reduce((s, v) => s + v, 0))}</div></div>
        <div className="stat-box"><div className="stat-label">Passes vendues</div><div className="stat-value">{a.passes_sold}</div></div>
        <div className="stat-box"><div className="stat-label">Utilisateurs</div><div className="stat-value">{a.total_users}</div></div>
      </div>

      {/* Graphique 7 jours */}
      <div className="panel">
        <h3><Icon.chart /> Récents (7j)</h3>
        <div className="chart">
          {a.daily.map((d, i) => (
            <div key={i} className="chart-col">
              <div className="chart-bar" style={{ height: `${(d.revenue_cents / max) * 100}%` }} />
              <span className="chart-label">{DAYS[i]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Revenu par produit */}
      <div className="panel">
        <h3><Icon.dollar /> Revenue par forfait</h3>
        {Object.keys(a.revenue_by_product).length === 0 ? (
          <p>No passes sold yet</p>
        ) : (
          Object.entries(a.revenue_by_product).map(([k, v]) => (
            <div key={k} className="list-row">
              <span style={{ fontWeight: 600 }}>{k}</span>
              <strong style={{ color: "#16a34a" }}>{money(v)}</strong>
            </div>
          ))
        )}
      </div>

      <div className="panel">
        <h3><Icon.users /> Users per pass</h3>
        <p className="hint">Répartition des ventes et taux de conversion par forfait.</p>
      </div>
    </div>
  );
}
