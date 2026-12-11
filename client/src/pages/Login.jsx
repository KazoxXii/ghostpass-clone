import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, session } from "../api.js";
import { Icon, Error, Button } from "../components.jsx";

export default function Login() {
  const navigate = useNavigate();
  const [step, setStep] = useState("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [code, setCode] = useState("");
  const [pendingToken, setPendingToken] = useState(null);
  const [demoCode, setDemoCode] = useState(null);
  const [resent, setResent] = useState("");
  const [error, setError] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [loading, setLoading] = useState(false);
  const [maintenance, setMaintenance] = useState(false);

  useEffect(() => {
    api.checkFeature("maintenance_mode").then((r) => setMaintenance(r.enabled)).catch(() => {});
  }, []);

  async function handleCredentials(e) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setPwdError("Password must be at least 6 characters");
      return;
    }
    setPwdError("");
    setLoading(true);
    try {
      // Le serveur envoie automatiquement un e-mail avec le code à6 chiffres
      const res = await api.loginStart(email.trim(), password);
      setPendingToken(res.pendingToken);
      setDemoCode(res.demoCode || null); // présent seulement si SMTP non configuré
      setResent("");
      setCode("");
      setStep("code");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCode(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.loginVerify(pendingToken, code.trim());
      session.set({ user: res.user }, res.access_token);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    setError(""); setResent("");
    try {
      await api.loginResend(pendingToken);
      setResent("Nouveau code envoyé ✓ vérifiez votre e-mail.");
      setCode("");
    } catch (err) {
      setError(err.message);
    }
  }

  if (maintenance) {
    return (
      <div className="center-box">
        <div className="icon-circle red"><Icon.alert width={48} height={48} /></div>
        <h2 className="center-title">Maintenance</h2>
        <p className="center-text">We're currently performing maintenance on our systems. Please check back shortly.</p>
        <Link to="/login"><Button>Try Again</Button></Link>
      </div>
    );
  }

  if (step === "code") {
    return (
      <>
        <div className="brand">
          <h2>Nono<span>Pass</span></h2>
          <p>Vérifiez votre code de connexion</p>
        </div>
        <div className="card">
          <Error>{error}</Error>
          {demoCode ? (
            <div className="demo-code">Code de vérification : <strong>{demoCode}</strong></div>
          ) : (
            <div className="demo-code" style={{ background: "#eef4ff", border: "1px solid #c7d7f5", color: "#1e3a8a" }}>
              Un code à 6 chiffres a été envoyé à <strong>{email}</strong>
            </div>
          )}
          {resent && <div className="success">{resent}</div>}
          <form onSubmit={handleCode}>
            <div className="field">
              <label htmlFor="code">Code à 6 chiffres</label>
              <div className="input-wrap">
                <input id="code" className="code-input" inputMode="numeric" maxLength={6} placeholder="000000"
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required autoFocus />
              </div>
              <p className="hint">Le code expire dans 5 minutes.</p>
            </div>
            <Button type="submit" loading={loading} disabled={code.length !== 6}>
              <Icon.check /> Vérifier
            </Button>
          </form>
          <div className="alt-line">
            <button className="btn-ghost" onClick={() => { setStep("credentials"); setCode(""); setError(""); setResent(""); }}>
              ← Retour
            </button>
            <button className="btn-ghost" onClick={resendCode}>
              Renvoyer le code
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="brand">
        <h2>Nono<span>Pass</span></h2>
        <p>Connectez-vous à votre compte</p>
      </div>
      <div className="card">
        <Error>{error}</Error>
        <form onSubmit={handleCredentials}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-wrap">
              <input id="email" type="email" placeholder="votre@email.com" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>
          <div className={`field ${pwdError ? "invalid" : ""}`}>
            <label htmlFor="password">Mot de passe</label>
            <div className="input-wrap">
              <input id="password" type={showPwd ? "text" : "password"} placeholder="Votre mot de passe"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPwdError(""); }}
                required />
              <button type="button" className="eye-btn" onClick={() => setShowPwd((v) => !v)} tabIndex={-1}
                aria-label={showPwd ? "Masquer" : "Afficher"}>
                {showPwd ? <Icon.eyeOff /> : <Icon.eye />}
              </button>
            </div>
            {pwdError && <div className="field-error">{pwdError}</div>}
          </div>
          <Button type="submit" loading={loading}><Icon.login /> Se connecter</Button>
          <div className="alt-line">
            Pas encore de compte ? <Link to="/register" className="link">Créer un compte</Link>
          </div>
        </form>
      </div>
    </>
  );
}
