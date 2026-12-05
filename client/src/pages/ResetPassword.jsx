import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { Icon, Error, Success, Button } from "../components.jsx";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState(token ? "form" : "verifying");

  // Sans jeton : l'original vérifie le lien, puis affiche « lien expiré ou invalide »
  useEffect(() => {
    if (token) return;
    const t = setTimeout(() => setPhase("invalid"), 2500);
    return () => clearTimeout(t);
  }, [token]);

  async function handleReset(e) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (password !== confirm) return setError("Les mots de passe ne correspondent pas");
    setLoading(true);
    try {
      await api.resetPassword(token, password);
      setSuccess("You can now log in with your new password.");
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  // Sans jeton : vérification puis état invalide (carte)
  if (!token) {
    return (
      <>
        <div className="brand">
          <h2>Ghost<span>Pass</span></h2>
          <p>Set a new password for your account</p>
        </div>
        <div className="card">
          {phase === "verifying" ? (
            <div className="reset-verifying">
              <div className="spinner" />
              <p>Verifying your reset link...</p>
            </div>
          ) : (
            <div className="reset-invalid">
              <div className="reset-lock"><Icon.lock width={28} height={28} style={{ color: "#cc0000" }} /></div>
              <h2>Link expired or invalid</h2>
              <p>This password reset link is no longer valid. Go back to the app and request a new one from More → Password.</p>
              <Link to="/login"><Button className="compact">Back to Login</Button></Link>
            </div>
          )}
        </div>
      </>
    );
  }

  // Avec jeton : nouveau mot de passe
  return (
    <>
      <div className="brand">
        <h2>Ghost<span>Pass</span></h2>
        <p>Set a new password for your account</p>
      </div>
      <div className="card">
        <Error>{error}</Error>
        <Success>{success}</Success>
        {!success && (
          <form onSubmit={handleReset}>
            <div className="field">
              <label htmlFor="pwd">New Password</label>
              <div className="input-wrap">
                <input id="pwd" type={showPwd ? "text" : "password"} placeholder="Minimum 6 caractères"
                  value={password} onChange={(e) => setPassword(e.target.value)} required />
                <button type="button" className="eye-btn" onClick={() => setShowPwd((v) => !v)} tabIndex={-1}>
                  {showPwd ? <Icon.eyeOff /> : <Icon.eye />}
                </button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirm New Password</label>
              <div className="input-wrap">
                <input id="confirm" type={showPwd ? "text" : "password"} placeholder="Confirmez"
                  value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
            </div>
            <Button type="submit" loading={loading}><Icon.lock /> Réinitialiser</Button>
          </form>
        )}
        <div className="alt-line"><Link to="/login" className="link">← Back to Login</Link></div>
      </div>
    </>
  );
}
