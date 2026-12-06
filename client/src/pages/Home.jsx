import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, session } from "../api.js";

/** QR code décoratif (motif déterministe) — pas de vraie donnée */
function QrMock() {
  const cells = [];
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 144; i++) cells.push(rand() > 0.5);

  return (
    <div
      className="qr"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(12, 1fr)",
        gap: "2px",
        padding: "8px",
      }}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <div key={i} style={{ background: on ? "#111827" : "transparent", borderRadius: "1px" }} />
      ))}
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const data = session.get();
  const [pass, setPass] = useState(null);

  useEffect(() => {
    if (data?.user?.email) {
      api
        .dayPassStatus(data.user.email)
        .then(setPass)
        .catch(() => setPass({ has_active_pass: false, pass: null }));
    }
  }, []);

  function logout() {
    session.clear();
    navigate("/login", { replace: true });
  }

  const hasPass = pass?.has_active_pass;

  return (
    <div className="home">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, color: "var(--brand)", fontSize: 24, fontWeight: 800 }}>
          Bonjour, {data?.user?.name?.split(" ")[0] || "voyageur"}
        </h2>
        <button
          onClick={logout}
          style={{
            background: "none",
            border: "1px solid #e5e7eb",
            color: "#6b7280",
            borderRadius: 8,
            padding: "8px 14px",
            cursor: "pointer",
            fontSize: 14,
            fontFamily: "inherit",
          }}
        >
          Déconnexion
        </button>
      </div>

      <div className="pass-card">
        <span className={`badge ${hasPass ? "" : "off"}`}>
          {hasPass ? "Pass actif" : "Aucun pass actif"}
        </span>
        <p className="label">Titulaire</p>
        <p className="name">{data?.user?.name || "—"}</p>
        <div className="meta">
          <span>{data?.user?.email}</span>
          <span>RTC</span>
        </div>
      </div>

      <div className="panel" style={{ textAlign: "center" }}>
        <h3>Votre billet</h3>
        <p>Présentez ce code au contrôleur.</p>
        <QrMock />
      </div>

      <div className="panel">
        <h3>Statut du pass</h3>
        <p>
          {pass === null
            ? "Chargement..."
            : hasPass
              ? "Votre pass est valide."
              : "Vous n'avez pas encore de pass. Abonnez-vous pour voyager."}
        </p>
      </div>
    </div>
  );
}
