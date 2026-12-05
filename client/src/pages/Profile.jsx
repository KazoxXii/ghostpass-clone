import { useState } from "react";
import { api, session } from "../api.js";
import { Icon, Error, Success, Button } from "../components.jsx";

/** Mon compte : profil, photo, email, mot de passe */
export default function Profile() {
  const { user } = session.get() || {};
  const [name, setName] = useState(user?.name || "");
  const [snapchat, setSnapchat] = useState(user?.snapchat || "");
  const [photo, setPhoto] = useState(user?.photo || "");
  const [showPhoto, setShowPhoto] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  function flash(m) { setMsg(m); setError(""); setTimeout(() => setMsg(""), 3000); }

  async function saveProfile(e) {
    e.preventDefault(); setLoading(true);
    try {
      const r = await api.updateProfile({ name, snapchat });
      const s = session.get(); s.user = r.user; session.set(s, localStorage.getItem("gp_token"));
      flash("Profil mis à jour");
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  async function savePhoto(initials) {
    try {
      const r = await api.updatePhoto(initials);
      const s = session.get(); s.user = r.user; session.set(s, localStorage.getItem("gp_token"));
      setPhoto(initials); setShowPhoto(false); flash("Photo mise à jour");
    } catch (err) { setError(err.message); }
  }

  async function saveEmail(e) {
    e.preventDefault(); setLoading(true);
    try {
      await api.updateEmail(newEmail, currentPwd);
      setShowEmail(false); setNewEmail(""); setCurrentPwd(""); flash("Confirmation sent");
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  async function savePassword(e) {
    e.preventDefault(); setLoading(true);
    try {
      await api.updatePassword(currentPwd, newPwd);
      setShowPwd(false); setCurrentPwd(""); setNewPwd(""); flash("Password updated");
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  const initials = (name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="home">
      <Error>{error}</Error>
      <Success>{msg}</Success>

      {/* En-tête profil */}
      <div className="profile-head">
        <button className="avatar-lg" onClick={() => setShowPhoto(true)}>
          {photo || initials}
        </button>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#164194" }}>{name}</div>
          <div style={{ color: "#6b7280", fontSize: 14 }}>{user?.email}</div>
          <div className="pill blue" style={{ marginTop: 8 }}>
            {user?.role === "admin" ? "Admin" : "Membre"} · Solde {((user?.credits || 0) / 100).toFixed(2)} $
          </div>
        </div>
      </div>

      {/* Infos */}
      <form onSubmit={saveProfile} className="panel">
        <h3>Account</h3>
        <div className="field">
          <label>Nom complet</label>
          <div className="input-wrap"><input value={name} onChange={(e) => setName(e.target.value)} required /></div>
        </div>
        <div className="field">
          <label>Nom d'utilisateur Snapchat</label>
          <div className="input-wrap">
            <input value={snapchat} onChange={(e) => setSnapchat(e.target.value)} placeholder="votre_snapchat" />
          </div>
        </div>
        <Button type="submit" loading={loading}><Icon.check /> Enregistrer</Button>
      </form>

      {/* Actions rapides */}
      <div className="tile-grid">
        <button className="tile" onClick={() => setShowPhoto(true)}>
          <span className="tile-icon"><Icon.camera /></span><span>Ma photo</span>
        </button>
        <button className="tile" onClick={() => setShowEmail(true)}>
          <span className="tile-icon"><Icon.mail /></span><span>Change Email</span>
        </button>
        <button className="tile" onClick={() => setShowPwd(true)}>
          <span className="tile-icon"><Icon.lock /></span><span>Change Password</span>
        </button>
      </div>

      {/* Modale photo */}
      {showPhoto && (
        <div className="modal-backdrop" onClick={() => setShowPhoto(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPhoto(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Ma photo</h3>
            <p className="hint">Elle remplace le logo dans le rond du billet.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "16px 0" }}>
              {["👻", "🚌", "🎫", "⭐", "🔵", "🌙"].map((p) => (
                <button key={p} className="avatar-option" onClick={() => savePhoto(p)}>{p}</button>
              ))}
            </div>
            <Button onClick={() => savePhoto("")}>Utiliser les initiales</Button>
          </div>
        </div>
      )}

      {/* Modale email */}
      {showEmail && (
        <div className="modal-backdrop" onClick={() => setShowEmail(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowEmail(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Change Email</h3>
            <form onSubmit={saveEmail}>
              <div className="field">
                <label>New Email</label>
                <div className="input-wrap">
                  <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required autoFocus />
                </div>
              </div>
              <div className="field">
                <label>Current Email / Mot de passe</label>
                <div className="input-wrap">
                  <input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} required />
                </div>
              </div>
              <Button type="submit" loading={loading}><Icon.mail /> Confirmer</Button>
            </form>
          </div>
        </div>
      )}

      {/* Modale mot de passe */}
      {showPwd && (
        <div className="modal-backdrop" onClick={() => setShowPwd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPwd(false)}>✕</button>
            <h3 style={{ color: "#164194", marginTop: 0 }}>Change Password</h3>
            <form onSubmit={savePassword}>
              <div className="field">
                <label>Mot de passe actuel</label>
                <div className="input-wrap">
                  <input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} required autoFocus />
                </div>
              </div>
              <div className="field">
                <label>New Password</label>
                <div className="input-wrap">
                  <input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required minLength={6} />
                </div>
              </div>
              <Button type="submit" loading={loading}><Icon.lock /> Mettre à jour</Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
