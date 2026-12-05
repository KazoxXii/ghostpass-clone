import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Annonces */
export default function Announcements() {
  const [list, setList] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => api.adminAnnouncements().then((r) => setAnnouncements(r.announcements)).catch((e) => setError(e.message));
  function setAnnouncements(a) { setList(a); setLoading(false); }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault(); setError("");
    try {
      await api.createAnnouncement({ title, content });
      await load(); setTitle(""); setContent(""); setMsg("Announcement saved successfully!");
      setTimeout(() => setMsg(""), 3000);
    } catch (err) { setError(err.message); }
  }

  async function remove(id) {
    try { await api.deleteAnnouncement(id); await load(); } catch (e) { setError(e.message); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">Announcements</h2>
      <p className="hint" style={{ marginBottom: 16 }}>Envoyez un message à tous les utilisateurs de l'application.</p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      <form onSubmit={create} className="panel">
        <h3><Icon.megaphone /> Nouvelle annonce</h3>
        <div className="field">
          <label>Title</label>
          <div className="input-wrap">
            <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus placeholder="Titre de l'annonce" />
          </div>
        </div>
        <div className="field">
          <label>Content</label>
          <div className="input-wrap">
            <textarea className="textarea" value={content} onChange={(e) => setContent(e.target.value)}
              required placeholder="Message affiché aux utilisateurs..." rows={4} />
          </div>
        </div>
        <Button type="submit"><Icon.plus /> Publier</Button>
      </form>

      <div className="panel">
        <h3>Annonces existantes</h3>
        {loading && <p>Loading announcements...</p>}
        {!loading && list.length === 0 && <p>No announcements yet</p>}
        {list.map((a) => (
          <div key={a.id} className="list-row">
            <div>
              <div style={{ fontWeight: 700 }}>{a.title}</div>
              <div className="hint">{a.content}</div>
              <div className="hint">{a.created_at}</div>
            </div>
            <button className="icon-btn" onClick={() => remove(a.id)} aria-label="Supprimer"><Icon.trash /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
