import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Icon } from "../components.jsx";

/** Liste des membres (/users) */
export default function Users() {
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.usersList().then((r) => setUsers(r.users)).catch((e) => setError(e.message));
  }, []);

  const filtered = (users || []).filter(
    (u) => !q || u.name.toLowerCase().includes(q.toLowerCase()) || u.email.includes(q.toLowerCase())
  );

  return (
    <div className="home">
      {error && <div className="error">{error}</div>}

      <div className="search-box">
        <Icon.search />
        <input placeholder="Rechercher un membre..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {users === null && <div className="panel"><p>Chargement...</p></div>}

      {users && filtered.length === 0 && (
        <div className="panel center-p">
          <h3>No users found</h3>
          <p>Try adjusting your search</p>
        </div>
      )}

      {filtered.map((u) => (
        <div key={u.id} className="list-row">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="avatar-sm">
              {(u.name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: 600 }}>{u.name}</div>
              <div className="hint">{u.email}</div>
            </div>
          </div>
          <span className="pill blue">Membre</span>
        </div>
      ))}
    </div>
  );
}
