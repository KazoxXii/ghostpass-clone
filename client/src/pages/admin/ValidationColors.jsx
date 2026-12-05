import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Couleurs de validation automatiques par date */
export default function ValidationColors() {
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [date, setDate] = useState("");
  const [color, setColor] = useState("#22c55e");
  const [label, setLabel] = useState("");

  useEffect(() => {
    api.adminValidationColors().then((r) => setEntries(r.entries || [])).catch((e) => setError(e.message));
  }, []);

  async function add(e) {
    e.preventDefault(); setError("");
    try {
      await api.saveValidationColors({ date, color, label });
      setEntries((x) => [...x, { date, color, label }]);
      setDate(""); setLabel(""); setMsg("Dot colors updated successfully!");
      setTimeout(() => setMsg(""), 3000);
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">Validation Colors</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Manage validation dot colors with automatic date-based changes (Eastern Time Zone).
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      <form onSubmit={add} className="panel">
        <h3><Icon.palette /> Add New Entry</h3>
        <div className="field">
          <label>Date</label>
          <div className="input-wrap">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>
        <div className="field">
          <label>Couleur</label>
          <div className="input-wrap">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="color-input" />
          </div>
        </div>
        <div className="field">
          <label>Description (Optional)</label>
          <div className="input-wrap">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Fête, événement..." />
          </div>
        </div>
        <Button type="submit"><Icon.plus /> Add your first entry</Button>
      </form>

      <div className="panel">
        <h3>Entries</h3>
        {entries.length === 0 ? (
          <div className="center-p">
            <p>No validation color entries found. Upload some JSON data to get started.</p>
          </div>
        ) : (
          entries.map((e, i) => (
            <div key={i} className="list-row">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="color-dot" style={{ background: e.color }} />
                <div>
                  <div style={{ fontWeight: 600 }}>{e.date}</div>
                  <div className="hint">{e.label || "Sans description"}</div>
                </div>
              </div>
              <code style={{ fontSize: 13, color: "#6b7280" }}>{e.color}</code>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
