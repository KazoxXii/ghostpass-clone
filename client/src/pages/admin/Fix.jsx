import { useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Outils de maintenance / debug */
export default function Fix() {
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  const [reminders, setReminders] = useState(null);
  const [busy, setBusy] = useState(false);

  async function sendReminders() {
    setBusy(true); setError("");
    try {
      const r = await api.sendReminders();
      setReminders(r.count || 0);
      setMsg("Rappels envoyés avec succès");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function checkExpiry() {
    setError("");
    try {
      const r = await fetch(`/api/users/day-pass-status.php?userEmail=${encodeURIComponent(email)}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("gp_token")}` },
      });
      const d = await r.json();
      setMsg(d.has_active_pass ? `Pass actif trouvé : ${d.pass.title}` : "Aucun pass actif pour cet email");
    } catch (e) { setError(e.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">Admin Fix</h2>
      <p className="hint" style={{ marginBottom: 16 }}>Administrative utilities</p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      <div className="panel" style={{ border: "2px dashed #f59e0b" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", color: "#b45309" }}>
          <Icon.alert />
          <strong>⚠️ This page should be removed before production!</strong>
        </div>
      </div>

      <div className="panel">
        <h3><Icon.activity /> DEV - Check Pass Expiry</h3>
        <div className="field">
          <label>Email</label>
          <div className="input-wrap">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@test.fr" />
          </div>
        </div>
        <Button onClick={checkExpiry} disabled={!email}><Icon.search /> Vérifier</Button>
        <p className="hint" style={{ marginTop: 8 }}>Mock expiry: vérifie le statut d'un pass sans validation.</p>
      </div>

      <div className="panel">
        <h3><Icon.megaphone /> Rappels de renouvellement</h3>
        <p className="hint">
          Clique sur « Aperçu » pour voir qui recevrait un rappel. Aucun e-mail n'est envoyé à cette étape.
        </p>
        <Button onClick={sendReminders} loading={busy}><Icon.mail /> Envoyer un test</Button>
        {reminders !== null && (
          <p className="hint" style={{ marginTop: 10, color: "#16a34a" }}>
            {reminders} rappel(s) envoyé(s) · Les rappels sont désactivés si le réglage admin est off.
          </p>
        )}
      </div>

      <div className="panel">
        <h3><Icon.info /> Quick test emails</h3>
        <p className="hint">Envoyer un test de vérification de pass à une adresse.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn-sm blue"
            onClick={() => {
              let me = "";
              try { me = JSON.parse(localStorage.getItem("np_session") || "{}")?.user?.email || ""; } catch { /* ignore */ }
              setEmail(me);
            }}
          >Mon email</button>
        </div>
      </div>
    </div>
  );
}
