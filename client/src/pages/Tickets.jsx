import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, store } from "../api.js";
import { Icon, BottomNav } from "../components.jsx";

/** Format date de l'original : 06/12/2026 at 00:21 */
const fmt = (d) => {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()} at ${p(x.getHours())}:${p(x.getMinutes())}`;
};

/** Calendrier avec coche / croix (identique au SVG de l'original) */
function CalIcon({ kind, size = 22, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 2V6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 2V6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 10H21" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {kind === "check" ? (
        <path d="M9 16L11 18L15 14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <path d="M10 14L14 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 14L10 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

/** Accueil : My tickets (reproduction exacte de l'original) */
export default function Tickets() {
  // Affichage instantané depuis le cache local, puis refresh en arrière-plan
  const [tickets, setTickets] = useState(() => store.read("np_tickets"));
  const [hasSub, setHasSub] = useState(() => !!store.read("np_sub")?.premium);
  const [loading, setLoading] = useState(() => store.read("np_tickets") === null);
  const [tab, setTab] = useState("current");
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.tickets()
      .then((r) => {
        const t = r.tickets || [];
        setTickets(t);
        store.write("np_tickets", t);
      })
      .catch(() => setTickets((v) => v || []))
      .finally(() => setLoading(false));
    api.subscription()
      .then((r) => {
        const premium = r.tier === "premium";
        setHasSub(premium);
        store.write("np_sub", { premium });
      })
      .catch(() => {});
  }, []);

  const skeleton = !hasSub && loading;
  const showEmpty = !loading && !hasSub;

  return (
    <div className="tk-page">
      {/* Bandeau logo + lien profil */}
      <div className="tk-logobar">
        <img src="/assets/rtclogo.png" alt="RTC Logo" />
        <Link to="/profile" className="tk-profile" aria-label="Profil">
          <Icon.user className="h-5 w-5" />
        </Link>
      </div>

      {/* Bandeau titre + onglets */}
      <div className="tk-head">
        <div className="tk-head-inner">
          <h1>My tickets</h1>
        </div>
        <div className="tk-tabs">
          <div className="tk-tabs-box">
            <button
              className={`tk-tab ${tab === "current" ? "active" : ""}`}
              onClick={() => setTab("current")}
            >
              Current tickets
              {tab === "current" && <span className="tk-tab-underline" />}
            </button>
            <div className="tk-tabs-divider" />
            <button
              className={`tk-tab ${tab === "remaining" ? "active" : ""}`}
              onClick={() => setTab("remaining")}
            >
              Remaining tickets
              {tab === "remaining" && <span className="tk-tab-underline" />}
            </button>
          </div>
        </div>
      </div>

      {/* Contenu */}
      <div className="tk-content">
        {skeleton && (
          <div className="tk-list">
            {[0, 1].map((i) => (
              <div key={i} className="tk-card">
                <div className="tk-card-head" style={{ height: 40 }}>
                  <div className="tk-count-box" style={{ height: 40 }}>
                    <div className="sk" style={{ width: 32, height: 24 }} />
                  </div>
                  <div className="tk-card-title-wrap">
                    <div className="sk" style={{ width: 176, height: 20 }} />
                  </div>
                </div>
                <div className="tk-card-body" style={{ height: 100 }}>
                  <div className="tk-valid">
                    <div className="sk" style={{ width: 80, height: 16 }} />
                    <div className="sk" style={{ width: 160, height: 20 }} />
                  </div>
                  <div className="tk-qr-cell">
                    <div className="sk" style={{ width: 60, height: 60 }} />
                  </div>
                </div>
                <div className="tk-card-foot">
                  <div className="sk" style={{ width: "100%", height: 40, borderRadius: 8 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {showEmpty && (
          <div className="tk-empty">
            <div className="tk-empty-icon">
              <Icon.ticket width={40} height={40} />
            </div>
            <h3>No subscription</h3>
            <p>Get started now and access all your transit tickets</p>
            <Link to="/store">
              <button className="tk-empty-btn">View Plans</button>
            </Link>
          </div>
        )}

        {hasSub && !loading && (
          <div className="tk-list">
            {(tickets || []).length === 0 ? (
              <div className="tk-noavail">
                <p>No tickets available</p>
              </div>
            ) : (
              tickets.map((t, i) => {
                // Pass admin → les deux cartes : RTC si le billet est RTC,
                // STLévis sinon (attribution admin = paquet RTC + STLévis)
                const isRtc = t.title.includes("RTC") || t.product_id === "rtc-1";
                const isLevi = !isRtc && (t.title.includes("STLévis") || t.title.includes("Levi") ||
                  t.product_id === "stlevis-monthly" || t.granted_by === "admin" || t.product_id === "admin-pass");
                return (
                  <div key={t.id} className="tk-item" style={{ animationDelay: `${i * 100}ms` }}>
                    <div className="tk-card">
                      {/* En-tête */}
                      <div className="tk-card-head">
                        <div className="tk-count-box">
                          <div className="tk-count-inner">
                            <img src="/assets/manticket.png" alt="ticket" width="35" height="35" />
                            <span className="tk-count-num">{t.count}</span>
                          </div>
                        </div>
                        <div className="tk-card-title-wrap">
                          <div className="tk-card-title">
                            {isLevi ? "STLévis - Mensuel - Régulier" : "RTC - 1 passage - Général"}
                          </div>
                        </div>
                      </div>

                      {/* Corps */}
                      {isLevi ? (
                        <div className="tk-card-body" style={{ height: 80 }}>
                          <div className="tk-valid tk-valid-center">
                            <div className="tk-valid-label">Valid until:</div>
                            <div className="tk-valid-row">
                              <CalIcon kind="cross" className="tk-ic-red" />
                              <span className="tk-valid-date">{fmt(t.valid_until)}</span>
                            </div>
                          </div>
                          <div className="tk-divider" style={{ bottom: 6 }} />
                          <div className="tk-qr-cell">
                            <img
                              src="/assets/qrcode1.png"
                              alt="QR Code"
                              className="tk-qr"
                              style={{ marginTop: 10 }}
                              onClick={() => navigate(`/ticket/${t.id}`)}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="tk-card-body" style={{ height: 100 }}>
                          <div className="tk-valid tk-valid-end">
                            <div className="tk-valid-label">Valid until:</div>
                            <div className="tk-valid-row">
                              <CalIcon kind="cross" className="tk-ic-red" />
                              <span className="tk-valid-date">{fmt(t.valid_until)}</span>
                            </div>
                          </div>
                          <div className="tk-divider" style={{ bottom: 4 }} />
                          <div className="tk-qr-cell">
                            <div className="tk-ongoing">
                              <span className="tk-ongoing-dot" />
                              <span className="tk-ongoing-txt">ongoing</span>
                            </div>
                            <img
                              src="/assets/qrcode1.png"
                              alt="QR Code"
                              className="tk-qr"
                              style={{ marginTop: 32 }}
                              onClick={() => navigate(`/ticket/${t.id}`)}
                            />
                          </div>
                        </div>
                      )}

                      {/* Bouton */}
                      <div className="tk-card-foot">
                        <button className="tk-validate" onClick={() => setSelected(t)}>
                          Validate a transfer
                        </button>
                      </div>
                    </div>

                    {/* Note */}
                    <div className="tk-note">
                      <Icon.info className="tk-note-ic" />
                      <p>Billet valide 90 minutes après validation</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Dialog « Are you on board? » */}
      {selected && (
        <div className="tk-dialog-back" onClick={() => setSelected(null)}>
          <div className="tk-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="tk-dialog-top">
              <svg className="tk-dialog-ic" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 9v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p>
                Are you on board? Your ticket must be produced in the event of an inspection.
                Please make sure you have enough battery power.
              </p>
            </div>
            <div className="tk-dialog-actions">
              <button className="tk-dialog-cancel" onClick={() => setSelected(null)}>Cancel</button>
              <button
                className="tk-dialog-ok"
                onClick={() => {
                  const id = selected.id;
                  setSelected(null);
                  navigate(`/ticket/${id}`);
                }}
              >
                Validate
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
