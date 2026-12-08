import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, session } from "../api.js";
import { Icon, Error, Success, ChangePasswordModal } from "../components.jsx";

/** Mon compte : carte Account (badge = vrai nom du plan), déconnexion, réglages */
export default function Profile() {
  const { user } = session.get() || {};
  const navigate = useNavigate();
  const [photo, setPhoto] = useState(user?.photo || "");
  const [showPhoto, setShowPhoto] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showBilling, setShowBilling] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [sub, setSub] = useState(null); // réponse complète subscription-stripe

  // Vrai nom du plan (Monthly / Quarterly / Semi-Annual / Standard) sur la carte
  useEffect(() => {
    api.subscription().then(setSub)
      .catch(() => setSub({ plan: "Standard", status: "inactive", next_payment: null }));
  }, []);

  function flash(m) { setMsg(m); setError(""); setTimeout(() => setMsg(""), 3000); }

  async function savePhoto(initials) {
    try {
      const r = await api.updatePhoto(initials);
      const s = session.get(); s.user = r.user; session.set(s, localStorage.getItem("np_token"));
      setPhoto(initials); setShowPhoto(false); flash("Photo mise à jour");
    } catch (err) { setError(err.message); }
  }

  async function openBilling() {
    setShowBilling(true);
    if (!sub) {
      try { setSub(await api.subscription()); } catch {}
    }
  }

  function logout() {
    session.clear();
    navigate("/login", { replace: true });
  }

  const initials = (user?.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  // Plan réel : Monthly / Quarterly / Semi-Annual / Daily / Yearly / Standard
  const plan = sub?.plan || "Standard";
  const active = sub?.status === "active";

  return (
    <div className="home">
      <Error>{error}</Error>
      <Success>{msg}</Success>

      {/* ---------- Carte Account ---------- */}
      <div className="panel account-card">
        <div className="account-head">
          <button className="avatar-lg" onClick={() => setShowPhoto(true)}>
            {photo || initials}
          </button>
          <div className="account-id">
            <div className="account-name">
              {user?.name}
              <span className={`pill ${!sub || sub.plan === "Standard" ? "gray" : "premium"}`}>
                {sub ? sub.plan : "…"}
              </span>
            </div>
            <div className="account-email">{user?.email}</div>
            <div className="account-client">Client ID : {String(user?.id || 1).padStart(6, "0")}</div>
          </div>
        </div>
        <button className="logout-red" onClick={logout}>
          <Icon.logout /> Se déconnecter
        </button>
      </div>

      {/* ---------- Réglages ---------- */}
      <div className="section-label">Settings</div>
      <div className="settings-list">
        <Row icon={<Icon.lock />} label="Password"
          sub="Modifier votre mot de passe" onClick={() => setShowPwd(true)} />
        <Row icon={<Icon.credit />} label="Billing"
          sub="Abonnement et factures" onClick={openBilling} />
        <Row icon={<Icon.help />} label="Contact Support"
          sub="Réponse sous 24 h" onClick={() => setShowSupport(true)} />
        <Row icon={<Icon.info />} label="About"
          sub="Version, conditions, confidentialité" onClick={() => setShowAbout(true)} />
      </div>

      {/* ---------- Modale photo ---------- */}
      {showPhoto && (
        <div className="modal-backdrop" onClick={() => setShowPhoto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPhoto(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Ma photo</h3>
            <p className="hint">Elle remplace le logo dans le rond du billet.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "16px 0" }}>
              {["👻", "🚌", "🎫", "⭐", "🔵", "🌙"].map((p) => (
                <button key={p} className="avatar-option" onClick={() => savePhoto(p)}>{p}</button>
              ))}
            </div>
            <button className="btn" onClick={() => savePhoto("")}>Utiliser les initiales</button>
          </div>
        </div>
      )}

      {/* ---------- Modale Change Password ---------- */}
      <ChangePasswordModal open={showPwd} onClose={() => setShowPwd(false)} />

      {/* ---------- Modale Billing ---------- */}
      {showBilling && (
        <div className="modal-backdrop" onClick={() => setShowBilling(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowBilling(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Billing</h3>
            <div className="billing-row">
              <span>Plan</span>
              <strong className={plan === "Standard" ? "" : "premium-text"}>{plan}</strong>
            </div>
            <div className="billing-row">
              <span>Statut</span>
              {active
                ? <span className="pill green">Actif</span>
                : <span className="pill gray">Inactif</span>}
            </div>
            <div className="billing-row">
              <span>Prochain paiement</span>
              <strong>
                {active && sub?.next_payment
                  ? new Date(sub.next_payment).toLocaleDateString("fr-FR")
                  : "—"}
              </strong>
            </div>
            <div className="billing-row">
              <span>Moyen de paiement</span>
              <strong>Paiement Stripe</strong>
            </div>
            <button className="btn" style={{ marginTop: 16 }}
              onClick={() => { setShowBilling(false); navigate("/store"); }}>
              <Icon.credit /> Gérer mon abonnement
            </button>
          </div>
        </div>
      )}

      {/* ---------- Modale Support ---------- */}
      {showSupport && (
        <div className="modal-backdrop" onClick={() => setShowSupport(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowSupport(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Contact Support</h3>
            <p style={{ color: "#6b7280", fontSize: 14 }}>Need help? Add me on Snapchat.</p>
            <p style={{ fontWeight: 700, color: "var(--brand)", fontSize: 18 }}>
              <a href="https://snapchat.com/t/Yw7z4ST9" target="_blank" rel="noopener noreferrer"
                style={{ color: "inherit", textDecoration: "underline" }}>@nonopass_help</a>
            </p>
            <p className="hint">L'admin vous répond en général sous 24 h.</p>
            <button className="btn" style={{ marginTop: 14 }} onClick={() => setShowSupport(false)}>
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* ---------- Modale About ---------- */}
      {showAbout && (
        <div className="modal-backdrop" onClick={() => setShowAbout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowAbout(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>About</h3>
            <p style={{ fontWeight: 800, fontSize: 22, color: "var(--brand)", margin: "0 0 4px" }}>
              Nono<span style={{ color: "var(--brand-dark)" }}>Pass</span>
            </p>
            <p className="hint">Version 1.0.0 • All rights reserved</p>
            <p style={{ color: "#6b7280", fontSize: 14 }}>
              Vos billets, vos abonnements et vos récompenses — au même endroit.
            </p>
            <div className="billing-row"><span>Conditions d'utilisation</span><span className="link">Voir</span></div>
            <div className="billing-row"><span>Politique de confidentialité</span><span className="link">Voir</span></div>
            <button className="btn" style={{ marginTop: 14 }} onClick={() => setShowAbout(false)}>
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ icon, label, sub, onClick }) {
  return (
    <button className="setting-row settings-row" onClick={onClick}>
      <span className="settings-icon">{icon}</span>
      <span className="settings-text">
        <span className="settings-label">{label}</span>
        <span className="settings-sub">{sub}</span>
      </span>
      <span className="settings-chevron"><Icon.arrowRight /></span>
    </button>
  );
}
