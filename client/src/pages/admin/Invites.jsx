import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Gestion des codes d'invitation */
export default function Invites() {
  const [invites, setInvites] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expires, setExpires] = useState("");

  const load = () => api.adminInvites().then((r) => setInvites(r.invites)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault(); setError("");
    try {
      await api.createInvite({ code: code || undefined, max_uses: maxUses ? Number(maxUses) : null, expires_at: expires || null });
      await load(); setShowCreate(false); setCode(""); setMaxUses(""); setExpires("");
      setMsg("Code créé avec succès");
    } catch (err) { setError(err.message); }
  }

  async function remove(c) {
    try { await api.deleteInvite(c); await load(); } catch (e) { setError(e.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">Invites</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Gérer qui peut accéder à l'application — créer des codes avec expiration et limite d'utilisation.
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h3 className="section-title" style={{ margin: 0 }}>Inscriptions</h3>
        <button className="btn-outline" onClick={() => setShowCreate(true)}><Icon.plus /> Nouveau code</button>
      </div>

      {invites.length === 0 && (
        <div className="panel center-p">
          <h3>Aucune invitation</h3>
          <p>Générez votre premier code d'invitation</p>
          <div style={{ marginTop: 12 }}><Button onClick={() => setShowCreate(true)}><Icon.invite /> Créer</Button></div>
        </div>
      )}

      {invites.map((i, idx) => (
        <div key={`${i.code}-${idx}`} className="list-row">
          <div>
            <code style={{ fontWeight: 800, color: "var(--brand)", fontSize: 16 }}>{i.code}</code>
            <div className="hint">
              {i.uses} utilisation{i.uses > 1 ? "s" : ""}
              {i.max_uses ? ` / ${i.max_uses}` : ""}
              {i.expires_at ? ` · expire le ${i.expires_at}` : " · sans expiration"}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className={`pill ${i.active ? "green" : "gray"}`}>{i.active ? "Active" : "Expired"}</span>
            <button className="icon-btn" onClick={() => remove(i.code)} aria-label="Supprimer"><Icon.trash /></button>
          </div>
        </div>
      ))}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowCreate(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Nouveau code d'invitation</h3>
            <form onSubmit={create}>
              <div className="field">
                <label>Code (laisser vide = auto)</label>
                <div className="input-wrap">
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MONCODE1" maxLength={12} />
                </div>
              </div>
              <div className="field">
                <label>Utilisations max</label>
                <div className="input-wrap">
                  <input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Illimité" min="1" />
                </div>
              </div>
              <div className="field">
                <label>Expire le (optionnel)</label>
                <div className="input-wrap">
                  <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
                </div>
              </div>
              <Button type="submit"><Icon.invite /> Créer le code</Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
