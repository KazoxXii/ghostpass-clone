import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Icon } from "../components.jsx";

/** Couleurs de validation (/colors) */
export default function Colors() {
  const [colors, setColors] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.colors().then((r) => setColors(r.colors)).catch((e) => setError(e.message));
  }, []);

  const entries = colors
    ? [
        { key: "today", label: "Today's Colors", desc: "Couleur du jour", color: colors.today },
        { key: "active", label: "Active", desc: "Billet actif", color: colors.active },
        { key: "pending", label: "Pending", desc: "En attente", color: colors.pending },
        { key: "inactive", label: "Inactive", desc: "Billet inactif", color: colors.inactive },
      ]
    : [];

  return (
    <div className="home">
      {error && <div className="error">{error}</div>}

      <div className="pass-card">
        <p className="label">Validation Dot Colors</p>
        <p className="name" style={{ fontSize: 20 }}>Today's Colors</p>
        <p style={{ opacity: 0.85, fontSize: 14, margin: 0 }}>
          Les points changent automatiquement selon la date (Eastern Time Zone).
        </p>
      </div>

      {!colors && <div className="panel"><p>Chargement...</p></div>}

      {entries.map((e) => (
        <div key={e.key} className="list-row">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="color-dot" style={{ background: e.color }} />
            <div>
              <div style={{ fontWeight: 600 }}>{e.label}</div>
              <div className="hint">{e.desc}</div>
            </div>
          </div>
          <code style={{ fontSize: 13, color: "#6b7280" }}>{e.color}</code>
        </div>
      ))}

      <div className="panel">
        <h3><Icon.info /> À propos</h3>
        <p>
          Ces couleurs sont gérées par les administrateurs et s'appliquent automatiquement
          à tous les billets selon la date de validation.
        </p>
      </div>
    </div>
  );
}
