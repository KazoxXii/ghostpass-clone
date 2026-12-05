import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Error } from "../../components.jsx";

/** Logs de déconnexion (connexions concurrentes) */
export default function Disconnects() {
  const [logs, setLogs] = useState(null);
  const [audit, setAudit] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.adminDisconnects().then((r) => setLogs(r.logs)).catch((e) => setError(e.message));
    api.adminLogs().then((r) => setAudit(r.logs)).catch(() => {});
  }, []);

  async function clearLogs() {
    try { await api.clearLogs(); setAudit([]); setMsg("Logs effacés"); setTimeout(() => setMsg(""), 2500); }
    catch (e) { setError(e.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">User Disconnects</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Suivre les déconnexions dues à des connexions concurrentes — track users disconnected
        due to concurrent logins from other devices.
      </p>

      <Error>{error}</Error>
      {msg && <div className="success">{msg}</div>}

      <div className="panel">
        <h3><Icon.activity /> View Disconnects</h3>
        {!logs && <p>Loading...</p>}
        {logs && logs.length === 0 && <p>No logs found</p>}
        {logs?.map((l) => (
          <div key={l.id} className="list-row">
            <div>
              <div style={{ fontWeight: 600 }}>{l.email}</div>
              <div className="hint">{l.device} · {l.reason}</div>
            </div>
            <span className="hint">{new Date(l.at).toLocaleString("fr-FR")}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}><Icon.shield /> Audit Trail</h3>
          <button className="btn-sm red" onClick={clearLogs}><Icon.trash /> Effacer tous les logs</button>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>• All actions are logged in the audit trail</p>
        {!audit && <p>Loading...</p>}
        {audit?.length === 0 && <p>Aucun log trouvé</p>}
        {audit?.slice(0, 20).map((l) => (
          <div key={l.id} className="list-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{l.action}</div>
              <div className="hint">{l.detail}</div>
            </div>
            <span className="hint">{new Date(l.at).toLocaleTimeString("fr-FR")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
