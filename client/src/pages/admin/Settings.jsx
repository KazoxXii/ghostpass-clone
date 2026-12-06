import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Error, Success } from "../../components.jsx";

const SETTINGS = [
  { key: "payments_enabled", label: "Payment Settings", desc: "The payment kill switch — désactive tous les paiements" },
  { key: "free_trial", label: "Free Trial", desc: "Essai gratuit de 3 jours pour les nouveaux clients" },
  { key: "maintenance_mode", label: "Maintenance Mode", desc: "Coupe l'accès à l'application pour tous les users" },
  { key: "registration_open", label: "Inscriptions", desc: "Ouvre ou ferme les inscriptions" },
  { key: "invite_code_required", label: "Code d'invitation", desc: "Exiger un code pour s'inscrire" },
  { key: "premium_features", label: "Premium Features", desc: "Fonctionnalités premium (vidéos, etc.)" },
  { key: "reminders_enabled", label: "Rappels de renouvellement", desc: "Envoi automatique des rappels d'abonnement" },
  { key: "admin_only", label: "Admin Only", desc: "Restreindre l'accès aux administrateurs" },
];

export default function Settings() {
  const [features, setFeatures] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.adminSettings().then((r) => setFeatures(r.features)).catch((e) => setError(e.message));
  }, []);

  async function toggle(key) {
    setError(""); setMsg("");
    try {
      const r = await api.toggleSetting(key, !features[key]);
      setFeatures(r.features);
      setMsg("Les modifications sont appliquées immédiatement et affectent tous les utilisateurs");
      setTimeout(() => setMsg(""), 3000);
    } catch (e) { setError(e.message); }
  }

  if (!features) return <div className="home"><div className="panel"><p>Loading...</p></div></div>;

  return (
    <div className="home">
      <h2 className="admin-h2">App Settings</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Activer ou désactiver des fonctionnalités spécifiques de l'application
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      {SETTINGS.filter((s) => s.key in features).map((s) => (
        <div key={s.key} className="setting-row">
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, color: "var(--brand)" }}>{s.label}</div>
            <div className="hint">{s.desc}</div>
          </div>
          <button
            className={`toggle ${features[s.key] ? "on" : ""}`}
            onClick={() => toggle(s.key)}
            aria-label={s.label}
          >
            <span className="toggle-knob" />
          </button>
        </div>
      ))}

      {features.admin_only && (
        <div className="error" style={{ marginTop: 16 }}>
          ⚠️ Ceci empêchera tous les utilisateurs non-administrateurs d'accéder à l'application.
        </div>
      )}
      {features.free_trial && (
        <div className="demo-code" style={{ marginTop: 16 }}>
          ⚠️ Ceci désactivera l'essai gratuit de 3 jours. Les nouveaux clients devront payer immédiatement.
        </div>
      )}
    </div>
  );
}
