import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Icon, Button, Error } from "../components.jsx";

/** Vidéos de billet */
export default function Videos() {
  const [videos, setVideos] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("15s");
  const [error, setError] = useState("");
  const [hasPass, setHasPass] = useState(true);

  useEffect(() => {
    api.videos().then((r) => setVideos(r.videos)).catch((e) => setError(e.message));
    api.dayPassStatus().then((r) => setHasPass(r.has_active_pass)).catch(() => {});
  }, []);

  async function create(e) {
    e.preventDefault(); setError("");
    try {
      const r = await api.createVideo(title, duration);
      setVideos((v) => [r.video, ...(v || [])]);
      setShowCreate(false); setTitle("");
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="home">
      <Error>{error}</Error>

      <div className="pass-card">
        <p className="label">Billet en vidéo</p>
        <p className="name" style={{ fontSize: 20 }}>Génère une vidéo de ton billet</p>
        <p style={{ opacity: 0.85, fontSize: 14, margin: 0 }}>
          Avec le vrai décompte et l'heure de validité, puis partage-la à tes amis.
        </p>
      </div>

      {!hasPass && (
        <div className="panel center-p">
          <div className="icon-circle blue" style={{ margin: "0 auto 12px" }}><Icon.video width={32} height={32} /></div>
          <h3>Réservé aux abonnés</h3>
          <p>Les vidéos de billet font partie de l'abonnement. Prends un pass pour y accéder.</p>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h3 className="section-title" style={{ margin: 0 }}>Mes vidéos</h3>
        <button className="btn-outline" onClick={() => setShowCreate(true)}><Icon.plus /> Créer</button>
      </div>

      {videos === null && <div className="panel"><p>Chargement...</p></div>}

      {videos && videos.length === 0 && (
        <div className="panel center-p">
          <h3>Aucune vidéo</h3>
          <p>Choisis une durée plus haut et crée ta première vidéo de billet à partager.</p>
        </div>
      )}

      {videos?.map((v) => (
        <div key={v.id} className="cart-item">
          <div className="cart-item-info">
            <div className="cart-item-title">{v.title}</div>
            <div className="cart-item-sub">{v.duration} · {v.created_at}</div>
          </div>
          <button className="btn-outline"><Icon.share /> Partager</button>
        </div>
      ))}

      {/* Modale création */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowCreate(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Créer une vidéo</h3>
            <form onSubmit={create}>
              <div className="field">
                <label>Titre</label>
                <div className="input-wrap">
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mon billet RTC" required autoFocus />
                </div>
              </div>
              <div className="field">
                <label>Durée de la vidéo</label>
                <div className="input-wrap">
                  <select value={duration} onChange={(e) => setDuration(e.target.value)} className="select">
                    <option value="10s">10 secondes</option>
                    <option value="15s">15 secondes</option>
                    <option value="30s">30 secondes</option>
                  </select>
                </div>
              </div>
              <Button type="submit"><Icon.video /> Créer la vidéo</Button>
            </form>
            <p className="hint" style={{ marginTop: 12 }}>
              Envoie ce lien à tes amis. Ils voient la vidéo et peuvent la télécharger, sans compte.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
