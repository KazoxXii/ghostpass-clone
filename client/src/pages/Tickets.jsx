import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, session } from "../api.js";
import { Icon, Button } from "../components.jsx";

/** Accueil : liste des billets (My tickets) */
export default function Tickets() {
  const [tickets, setTickets] = useState(null);
  const [pass, setPass] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.tickets().then((r) => setTickets(r.tickets)).catch((e) => setError(e.message));
    api.dayPassStatus().then(setPass).catch(() => {});
  }, []);

  async function validate(id) {
    try {
      await api.validateTicket(id);
      setTickets((ts) => ts.map((t) => (t.id === id ? { ...t, validated: true } : t)));
    } catch (e) { setError(e.message); }
  }

  const now = new Date();
  const active = (tickets || []).filter((t) => new Date(t.valid_until) > now);
  const expired = (tickets || []).filter((t) => new Date(t.valid_until) <= now);

  return (
    <div className="home">
      {error && <div className="error">{error}</div>}

      {/* Carte pass principale */}
      <div className="pass-card">
        <span className={`badge ${pass?.has_active_pass ? "" : "off"}`}>
          {pass?.has_active_pass ? "Active Pass Found" : "No subscription"}
        </span>
        <p className="label">Votre accès</p>
        <p className="name">{session.get()?.user?.name || "Voyageur"}</p>
        <div className="meta">
          <span>{session.get()?.user?.email}</span>
          <span>RTC</span>
        </div>
      </div>

      {tickets === null && <div className="panel"><p>Chargement...</p></div>}

      {tickets && tickets.length === 0 && (
        <div className="panel center-p">
          <div className="icon-circle blue" style={{ margin: "0 auto 12px" }}><Icon.ticket width={32} height={32} /></div>
          <h3>No tickets available</h3>
          <p>Get started now and access all your transit tickets</p>
          <div style={{ marginTop: 16 }}>
            <Link to="/store"><Button><Icon.store /> View Plans</Button></Link>
          </div>
        </div>
      )}

      {active.length > 0 && (
        <>
          <h3 className="section-title">Active Ticket</h3>
          {active.map((t) => (
            <TicketRow key={t.id} t={t} onValidate={validate} />
          ))}
        </>
      )}

      {expired.length > 0 && (
        <>
          <h3 className="section-title">Inactive Ticket</h3>
          {expired.map((t) => <TicketRow key={t.id} t={t} expired />)}
        </>
      )}

      {tickets && tickets.length > 0 && (
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <Link to="/store" className="link">Acheter des billets →</Link>
        </div>
      )}
    </div>
  );
}

function TicketRow({ t, expired, onValidate }) {
  const isLevi = t.title.includes("Levi");
  const remain = new Date(t.valid_until) - new Date();
  const mins = Math.max(0, Math.floor(remain / 60000));

  return (
    <Link to={`/ticket/${t.id}`} className="ticket-row">
      <div className="ticket-count">
        <span className="ticket-num">{t.count}</span>
      </div>
      <div className="ticket-main">
        <div className="ticket-title">{isLevi ? "STLévis - Mensuel - Régulier" : t.title}</div>
        <div className="ticket-sub">
          {expired ? (
            <span className="pill gray">Expired</span>
          ) : t.validated ? (
            <span className="pill green">Valid · {mins} min restantes</span>
          ) : (
            <span className="pill blue">Active Ticket</span>
          )}
        </div>
      </div>
      <div className="ticket-arrow">
        {expired ? <Icon.calendar width={20} height={20} style={{ color: "#9ca3af" }} /> : <Icon.check width={20} height={20} style={{ color: "#16a34a" }} />}
      </div>
    </Link>
  );
}
