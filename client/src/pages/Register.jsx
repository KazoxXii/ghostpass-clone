import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { Icon, Error, Button } from "../components.jsx";

export default function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [referral] = useState(params.get("ref") || "");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [inviteRequired, setInviteRequired] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    api.checkFeature("invite_code_required").then((r) => setInviteRequired(!!r.enabled)).catch(() => {});
    api.checkFeature("registration_open").then((r) => setClosed(!r.enabled)).catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.register(name.trim(), email.trim(), password, invite.trim(), referral);
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (closed) {
    return (
      <div className="center-box">
        <div className="icon-circle red"><Icon.alert width={48} height={48} /></div>
        <h2 className="center-title">Inscriptions fermées</h2>
        <p className="center-text">Les inscriptions sont temporairement suspendues. Contactez le support pour plus d'informations.</p>
        <Link to="/login"><Button>Retour à la connexion</Button></Link>
      </div>
    );
  }

  return (
    <>
      <div className="brand">
        <div className="brand-icon" aria-hidden="true">N</div>
        <h2>Nono<span>Pass</span></h2>
        <p>Créez votre compte gratuitement</p>
      </div>
      <div className="card">
        <Error>{error}</Error>
        {referral && <div className="success">Code de parrainage appliqué !</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Nom complet</label>
            <div className="input-wrap">
              <input id="name" type="text" placeholder="Jean Dupont" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-wrap">
              <input id="email" type="email" placeholder="votre@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="password">Mot de passe</label>
            <div className="input-wrap">
              <input id="password" type={showPwd ? "text" : "password"} placeholder="Minimum 6 caractères"
                value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="eye-btn" onClick={() => setShowPwd((v) => !v)} tabIndex={-1}>
                {showPwd ? <Icon.eyeOff /> : <Icon.eye />}
              </button>
            </div>
          </div>
          {inviteRequired && (
            <div className="field">
              <label htmlFor="invite">Code d'invitation</label>
              <div className="input-wrap">
                <input id="invite" type="text" placeholder="8 caractères" value={invite}
                  onChange={(e) => setInvite(e.target.value)} required maxLength={8} />
              </div>
              <p className="hint">Demandez un code à un ami</p>
            </div>
          )}
          <Button type="submit" loading={loading}><Icon.userPlus /> Créer mon compte</Button>
          <div className="alt-line">Déjà inscrit ? <Link to="/login" className="link">Se connecter</Link></div>
        </form>
      </div>
    </>
  );
}
