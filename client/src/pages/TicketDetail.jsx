import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api } from "../api.js";
import { Icon, Button, Error } from "../components.jsx";

/** Détail d'un billet avec QR + validation */
export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.ticket(id).then((r) => setTicket(r.ticket)).catch((e) => setError(e.message));
  }, [id]);

  async function validate() {
    setLoading(true);
    try {
      const r = await api.validateTicket(id);
      setTicket(r.ticket);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function share() {
    const url = `${location.origin}/v/${id}`;
    try {
      if (navigator.share) await navigator.share({ title: "Mon billet GhostPass", url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch {}
  }

  if (error) return <div className="home"><Error>{error}</Error><Link to="/" className="link">← Back to Tickets</Link></div>;
  if (!ticket) return <div className="home"><div className="panel"><p>Chargement...</p></div></div>;

  const remain = new Date(ticket.valid_until) - new Date();
  const mins = Math.max(0, Math.floor(remain / 60000));
  const expired = remain <= 0;

  return (
    <div className="home">
      <button className="btn-ghost" onClick={() => navigate(-1)} style={{ marginBottom: 16 }}>
        ← Back to Tickets
      </button>

      <div className="ticket-detail-card">
        <div className="ticket-detail-head">
          <div className="ticket-count big"><span className="ticket-num">{ticket.count}</span></div>
          <div>
            <div className="ticket-title">{ticket.title}</div>
            <div className="ticket-sub">
              {expired ? <span className="pill gray">Expired</span>
                : ticket.validated ? <span className="pill green">Validé</span>
                : <span className="pill blue">Active Ticket</span>}
            </div>
          </div>
        </div>

        {/* QR */}
        <div className="qr-wrap">
          <QrPattern seed={ticket.id} />
        </div>

        {!expired && !ticket.validated && (
          <Button onClick={validate} loading={loading}><Icon.check /> Valider le billet</Button>
        )}

        {ticket.validated && !expired && (
          <div className="validity-box">
            <Icon.calendar width={22} height={22} />
            <div>
              <strong>Expire dans : {mins} minutes</strong>
              <div style={{ fontSize: 13, opacity: 0.85 }}>
                {new Date(ticket.valid_until).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        )}

        {expired && <div className="pill gray" style={{ justifyContent: "center", padding: 12 }}>Déjà expirée</div>}
      </div>

      <div className="panel">
        <h3>Notes</h3>
        <p>Billet valide 90 minutes après validation. Présentez ce code au contrôleur.</p>
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button className="btn-outline" onClick={share}>
            <Icon.share /> {copied ? "Lien copié !" : "Partager"}
          </button>
        </div>
      </div>

      <div className="panel">
        <h3>Détails</h3>
        <p>Commandé le {new Date(ticket.purchased_at).toLocaleDateString("fr-FR")}</p>
        <p>ID : {ticket.id}</p>
      </div>
    </div>
  );
}

/** QR décoratif déterministe */
function QrPattern({ seed }) {
  let s = 0;
  for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) % 100000;
  const cells = [];
  for (let i = 0; i < 441; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    cells.push(s / 2147483648 > 0.5);
  }
  return (
    <div className="qr" style={{ display: "grid", gridTemplateColumns: "repeat(21, 1fr)", gap: 1, padding: 10 }}>
      {cells.map((on, i) => (
        <div key={i} style={{ background: on ? "#111827" : "transparent", borderRadius: 1 }} />
      ))}
    </div>
  );
}
