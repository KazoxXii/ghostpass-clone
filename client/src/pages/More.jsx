import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, session } from "../api.js";
import { Icon, Error } from "../components.jsx";

/** Menu "More" — grille d'accès rapide */
export default function More() {
  const navigate = useNavigate();
  const { user } = session.get() || {};
  const [isAdmin, setIsAdmin] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [pwd, setPwd] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role === "admin") setIsAdmin(true);
  }, [user]);

  async function changePassword(e) {
    e.preventDefault();
    setError(""); setMsg("");
    try {
      await api.updatePassword(pwd, pwd);
      setMsg("Password updated");
      setShowPwd(false); setPwd("");
    } catch (err) { setError(err.message); }
  }

  function logout() {
    session.clear();
    navigate("/login", { replace: true });
  }

  return (
    <div className="home">
      <Error>{error}</Error>
      {msg && <div className="success">{msg}</div>}

      {/* Compte */}
      <div className="section-label">My account</div>
      <div className="tile-grid">
        <Tile icon={<Icon.camera />} label="Ma photo" to="/profile" />
        <Tile icon={<Icon.video />} label="Vidéos" to="/videos" />
        <Tile icon={<Icon.lock />} label="Password" onClick={() => setShowPwd(true)} />
      </div>

      <div className="tile-grid">
        <Tile icon={<Icon.heart />} label="Affiliate" to="/affiliate" />
        <Tile icon={<Icon.help />} label="Support" onClick={() => setShowSupport(true)} />
        <Tile icon={<Icon.users />} label="Communauté" to="/users" />
      </div>

      <div className="tile-grid">
        <Tile icon={<Icon.palette />} label="Couleurs" to="/colors" />
        <Tile icon={<Icon.user />} label="Mon compte" to="/profile" />
        <Tile icon={<Icon.logout />} label="Déconnexion" onClick={logout} danger />
      </div>

      {/* Admin */}
      {isAdmin && (
        <>
          <div className="section-label">Administration</div>
          <div className="tile-grid">
            <Tile icon={<Icon.grid />} label="Dashboard" to="/admin/dashboard" />
            <Tile icon={<Icon.users />} label="Users" to="/admin/users" />
            <Tile icon={<Icon.settings />} label="Settings" to="/admin/settings" />
          </div>
          <div className="tile-grid">
            <Tile icon={<Icon.invite />} label="Invites" to="/admin/invites" />
            <Tile icon={<Icon.chart />} label="Analytics" to="/admin/analytics" />
            <Tile icon={<Icon.dollar />} label="Credits" to="/admin/credits" />
          </div>
          <div className="tile-grid">
            <Tile icon={<Icon.heart />} label="Affiliés" to="/admin/affiliates" />
            <Tile icon={<Icon.megaphone />} label="Annonces" to="/admin/announcements" />
            <Tile icon={<Icon.activity />} label="Déconnexions" to="/admin/disconnects" />
          </div>
          <div className="tile-grid">
            <Tile icon={<Icon.palette />} label="Validation" to="/admin/validation-colors" />
            <Tile icon={<Icon.alert />} label="Fix" to="/admin/fix" />
            <span />
          </div>
        </>
      )}

      <div className="app-footer" style={{ marginTop: 24, border: "none" }}>
        Version 1.0.0 • All rights reserved
      </div>

      {/* Modale mot de passe */}
      {showPwd && (
        <div className="modal-backdrop" onClick={() => setShowPwd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPwd(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Change Password</h3>
            <form onSubmit={changePassword}>
              <div className="field">
                <label>Nouveau mot de passe</label>
                <div className="input-wrap">
                  <input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required minLength={6} autoFocus />
                </div>
              </div>
              <button className="btn" type="submit"><Icon.check /> Mettre à jour</button>
            </form>
          </div>
        </div>
      )}

      {/* Modale support */}
      {showSupport && (
        <div className="modal-backdrop" onClick={() => setShowSupport(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowSupport(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Need help?</h3>
            <p style={{ color: "#6b7280" }}>Contactez-nous — ajoutons-nous sur Snapchat.</p>
            <p style={{ fontWeight: 700, color: "#164194" }}>ghost_passs</p>
            <p className="hint">L'admin vous contactera sur Snapchat pour finaliser le paiement.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ icon, label, to, onClick, danger }) {
  const cls = `tile ${danger ? "danger" : ""}`;
  if (to) return <Link to={to} className={cls}><span className="tile-icon">{icon}</span><span>{label}</span></Link>;
  return <button className={cls} onClick={onClick}><span className="tile-icon">{icon}</span><span>{label}</span></button>;
}
