import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import { api, readDotColors } from "../api.js";

/** Format date de l'original : 05/12/2026 at 23:08 */
const fmt = (d) => {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()} at ${p(x.getHours())}:${p(x.getMinutes())}`;
};
/** Format court pour le QR agrandi : 06/12/2026 / 00:39 */
const short = (d) => {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, "0");
  return { day: `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()}`, time: `${p(x.getHours())}:${p(x.getMinutes())}` };
};
/** ISO avec offset, comme J_() de l'original */
const iso = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, "+00:00");
/** Code billet : 1-6A + 10 caractères hex (m=() de l'original) */
const genCode = () => {
  const hex = "0123456789ABCDEF";
  let t = "";
  for (let i = 0; i < 10; i++) t += hex[Math.floor(16 * Math.random())];
  return `1-6A${t}`;
};

const P = 100; // secondes avant stabilisation du timer (01:40)
const O = 1800; // 30 min pour la barre de progression

/** Calendrier coche / croix (SVG de l'original) */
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

/** Modal « Show QR code » (Y_ de l'original) */
function QrModal({ code, start, end, onClose }) {
  const [data, setData] = useState("");
  const payload = JSON.stringify({ to: iso(end), id: code, from: iso(start) });

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(payload, {
      version: 11, errorCorrectionLevel: "H", margin: 1, width: 720,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((d) => { if (alive) setData(d); })
      .catch((e) => console.error("QR generation failed:", e));
    return () => { alive = false; };
  }, [payload]);

  const e = short(end);
  return (
    <div className="qrz">
      <div className="qrz-top">
        <div className="qrz-backrow">
          <button type="button" aria-label="Back" className="qrz-back" onClick={onClose}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </div>
        <div className="qrz-box">
          {data && (
            <>
              <img src={data} alt="Ticket QR code" />
              <span className="qrz-flash" />
            </>
          )}
        </div>
        <div className="qrz-code">{code}</div>
      </div>
      <div className="qrz-bottom">
        <div className="qrz-expire">
          Expire le {e.day}
          <br />à {e.time}
        </div>
      </div>
    </div>
  );
}

/** Détail billet : vue plein écran après validation (composant RTC de l'original) */
export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");

  const [elapsed, setElapsed] = useState(0);   // r : timer 0 → 100 s
  const [bar, setBar] = useState(0);           // s : barre 0 → 1800
  const [stabilized, setStabilized] = useState(false); // i
  const [start, setStart] = useState(() => new Date());          // l
  const [end, setEnd] = useState(() => new Date(Date.now() + 54e5)); // d
  const [code, setCode] = useState(genCode);   // p
  const [qrOpen, setQrOpen] = useState(false); // v
  const [pressed, setPressed] = useState(false); // w

  // Points de validation : couleurs du jour affichées tout de suite
  // (cache local), rafraîchies en arrière-plan — aucune attente
  const [dotLeft, setDotLeft] = useState(() => readDotColors()?.leftDot || "#ef4444");
  const [dotRight, setDotRight] = useState(() => readDotColors()?.rightDot || "#ef4444");

  const [touch, setTouch] = useState(null);    // N : position du doigt
  const bgRef = useRef(null);                  // S

  // Chargement du billet
  useEffect(() => {
    let alive = true;
    api.tickets()
      .then((r) => {
        if (!alive) return;
        const t = (r.tickets || []).find((x) => x.id === id);
        if (t) {
          setTicket(t);
          // Pass admin (durée réelle : 1 jour → 2 ans) : la période affichée
          // est celle du pass, pas la fenêtre de 90 min des abonnements
          if (t.granted_by === "admin" || t.product_id === "admin-pass") {
            if (t.purchased_at) setStart(new Date(t.purchased_at));
            if (t.valid_until) setEnd(new Date(t.valid_until));
          }
        }
        else setError("Billet introuvable");
      })
      .catch((e) => alive && setError(e.message || "Billet introuvable"));
    return () => { alive = false; };
  }, [id]);

  // Réinitialisation à l'ouverture (useEffect [id,m] de l'original)
  useEffect(() => {
    setElapsed(0);
    setBar(0);
    setStabilized(false);
    const now = new Date();
    setStart(now);
    setEnd(new Date(now.getTime() + 54e5));
    setCode(genCode());
  }, [id]);

  // Couleurs du jour (getTodaysColors de l'original) : cache d'abord,
  // puis mise à jour silencieuse dès que l'API répond
  useEffect(() => {
    let alive = true;
    api.todaysColorsCached().fresh.then((c) => {
      if (!alive) return;
      setDotLeft(c.leftDot || "#ef4444");
      setDotRight(c.rightDot || "#ef4444");
    });
    return () => { alive = false; };
  }, []);

  // Compteur : timer (0→100 s) + barre (0→1800), 1 fois par seconde
  useEffect(() => {
    const iv = setInterval(() => {
      setElapsed((r) => {
        if (r >= P || stabilized) return r;
        const t = r + 1;
        if (t >= P) {
          setStabilized(true);
          const now = new Date();
          setStart(now);
          setEnd(new Date(now.getTime() + 54e5));
          return P;
        }
        return t;
      });
      setBar((s) => Math.min(s + 1, O));
    }, 1000);
    return () => clearInterval(iv);
  }, [stabilized]);

  // --- Glisser le doigt sur le fond : le rond de points suit le pointeur ---
  const onDown = useCallback((e) => {
    e.preventDefault();
    document.body.style.overflow = "hidden";
    const rect = bgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const p = "touches" in e ? e.touches[0] : e;
    setTouch({ x: p.clientX - rect.left, y: p.clientY - rect.top });
  }, []);
  const onMove = useCallback((e) => {
    if (!touch) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = bgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const p = "touches" in e ? e.touches[0] : e;
    setTouch({ x: p.clientX - rect.left, y: p.clientY - rect.top });
  }, [touch]);
  const onUp = useCallback((e) => {
    e.preventDefault();
    document.body.style.overflow = "";
    setTouch(null);
  }, []);

  if (error) {
    return (
      <div className="tv-error" style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#6b7280" }}>{error}</p>
        <button className="btn" style={{ maxWidth: 260, margin: "16px auto 0" }} onClick={() => navigate("/")}>
          ← Back to Tickets
        </button>
      </div>
    );
  }

  const isRtcT = ticket?.title?.includes("RTC") || ticket?.product_id === "rtc-1";
  const title = !isRtcT && (ticket?.title?.includes("STLévis") || ticket?.title?.includes("Levi") ||
    ticket?.product_id === "stlevis-monthly" ||
    ticket?.granted_by === "admin" || ticket?.product_id === "admin-pass")
    ? "STLévis - Mensuel - Régulier"
    : "RTC - 1 passage - Général";
  const isLevi = title.startsWith("STLévis");
  // L'original hardcode "For RTC only" sur les deux cartes (vérifié sur /ticket/levi-mock)
  const agency = "For RTC only";
  const bg = isLevi ? "/assets/levi.jpg" : "/assets/backround.jpg";
  const progress = stabilized ? 100 : (bar / O) * 100;
  const mmss = (e) => `${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}`;

  return (
    <div className="tv-root no-select ticket-slide-in">
      {/* Barre supérieure + bouton retour */}
      <div className="tv-header app-header bg-transparent">
        <div className="tv-header-inner">
          <button type="button" className="tv-back" onClick={() => navigate("/")} aria-label="Retour">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M15 18L9 12L15 6" stroke="var(--brand-deep)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="mx-auto" />
        </div>
      </div>

      {/* Fond photo + logo chameau + cartes */}
      <div
        ref={bgRef}
        className={`tv-bg user-select-none ${touch ? "is-touching" : ""}`}
        style={{ backgroundImage: `url(${bg})` }}
        onTouchStart={onDown}
        onTouchMove={onMove}
        onTouchEnd={onUp}
        onTouchCancel={onUp}
        onMouseDown={onDown}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        onMouseMove={(e) => { if (e.buttons === 1 && touch) onMove(e); }}
      >
        <div className="tv-logo-container">
          <div className="tv-logo-circle">
            <div className="tv-logo-image">
              <img src="/assets/camel.jpg" alt="" />
            </div>
            <div className={`rotate-container ${touch ? "opacity-0" : "opacity-100"}`} style={{ transition: touch ? "none" : "opacity .3s" }}>
              <div className="dot dot-left" style={{ backgroundColor: dotLeft }} />
              <div className="dot dot-right" style={{ backgroundColor: dotRight }} />
            </div>
          </div>
        </div>

        {/* Points suivant le doigt */}
        {touch && (
          <div className="tv-touch" style={{ left: `${touch.x}px`, top: `${touch.y}px`, transform: "translate(-50%, -50%)" }}>
            {/* Cercle transparent (l'original : logo-circle sans bg-white) */}
            <div className="tv-logo-circle" style={{ boxShadow: "none", background: "transparent" }}>
              <div className="rotate-container-fast">
                <div className="dot dot-touch dot-left" style={{ backgroundColor: dotLeft }} />
                <div className="dot dot-touch dot-right" style={{ backgroundColor: dotRight }} />
              </div>
            </div>
          </div>
        )}

        <div className="tv-bottom">
          <div className="tv-spacer" />
          <div className="tv-cards">
            {/* Carte 1 : validity period + QR */}
            <div className="tv-card">
              <div className="tv-card-head">
                <div className="tv-count-box">
                  <div className="tv-count-inner">
                    <img src="/assets/manticket.png" alt="ticket" width="35" height="35" />
                    <span className="tv-count-num">{ticket?.count ?? 1}</span>
                  </div>
                </div>
                <div className="tv-title-wrap">
                  <div className="tv-title">{title}</div>
                </div>
              </div>
              <div className="tv-card-body">
                <div className="tv-valid">
                  <div className="tv-valid-label">Validity period</div>
                  <div className="tv-rows">
                    <div className="tv-row">
                      <CalIcon kind="check" className="tv-ic-green" />
                      <span className="tv-date tv-date-muted">{fmt(start)}</span>
                    </div>
                    <div className="tv-row">
                      <CalIcon kind="cross" className="tv-ic-red" />
                      <span className="tv-date">{fmt(end)}</span>
                    </div>
                  </div>
                </div>
                <div className="tv-divider" />
                <div className="tv-qr-cell">
                  {/* stopPropagation identique à l'original : sans ça, touchstart remonte
                      au fond tv-bg (preventDefault) et le clic QR n'ouvre jamais la modale */}
                  <button
                    type="button"
                    aria-label="Show QR code"
                    className={`tv-qr-btn ${pressed ? "pressed" : ""}`}
                    onMouseDown={(e) => { e.stopPropagation(); setPressed(true); }}
                    onMouseUp={() => setPressed(false)}
                    onMouseLeave={() => setPressed(false)}
                    onTouchStart={(e) => { e.stopPropagation(); setPressed(true); }}
                    onTouchEnd={(e) => { e.stopPropagation(); setPressed(false); setQrOpen(true); }}
                    onTouchCancel={() => setPressed(false)}
                    onDragStart={(e) => e.preventDefault()}
                    onClick={() => setQrOpen(true)}
                  >
                    <img src="/assets/qrcode1.png" alt="QR Code" className="tv-qr" draggable={false} />
                    {pressed && <span className="tv-qr-veil" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Carte 2 : timer + code */}
            <div className="tv-card">
              <div className="tv-card-head">
                <div className="tv-timer-box">{mmss(elapsed)}</div>
                <div className="tv-title-wrap">
                  <div className="tv-title">{agency}</div>
                </div>
              </div>
              <div className="tv-code-body">
                <div className="tv-code-row">
                  <CalIcon kind="check" size={18} className="tv-ic-green" />
                  <span className="tv-code-date">{fmt(end)}</span>
                </div>
                <div className="tv-code">{code}</div>
              </div>
            </div>

            {/* Barre de progression */}
            <div className="tv-progress">
              <div className="tv-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* QR agrandi */}
      {qrOpen && <QrModal code={code} start={start} end={end} onClose={() => setQrOpen(false)} />}
    </div>
  );
}
