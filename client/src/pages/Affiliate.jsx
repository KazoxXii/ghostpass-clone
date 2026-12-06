import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Icon, Error, Success, BottomNav } from "../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;
const MIN = 2500; // $25.00 minimum

/** Programme d'affiliation (relevé DOM sur l'original) */
export default function Affiliate() {
  const [data, setData] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPayout, setShowPayout] = useState(false);
  const [snap, setSnap] = useState("");
  const [amount, setAmount] = useState("");

  async function load() {
    try { setData(await api.affiliate()); } catch (e) { setError(e.message); }
    try { const r = await api.payouts(); setPayouts(r.payouts); } catch {}
  }

  useEffect(() => { load(); }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(data.link);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function requestPayout(e) {
    e.preventDefault(); setError("");
    const cents = Math.round(parseFloat(amount || "0") * 100);
    if (!snap.trim()) return setError("Veuillez entrer votre nom d'utilisateur Snapchat");
    if (!cents) return setError("Veuillez entrer un montant");
    if (cents < MIN) return setError(`Minimum ${money(MIN)} requis`);
    if (cents > (data?.stats?.available_cents || 0)) return setError("Solde disponible insuffisant");
    setBusy(true);
    try {
      await api.payout(cents);
      const r = await api.payouts(); setPayouts(r.payouts);
      setShowPayout(false); setAmount(""); setSnap("");
      setMsg(`Demande de ${money(cents)} envoyée avec succès !`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (!data) {
    return (
      <div className="af-page">
        <AfHeader />
        <div className="af-scroll"><div className="af-card"><div className="af-card-body">Chargement du programme d'affiliation...</div></div></div>
        <BottomNav />
      </div>
    );
  }

  const st = data.stats || {};
  const available = st.available_cents || 0;
  const canRequest = available >= MIN;
  const minLabel = money(data.min_payout_cents || MIN);

  return (
    <div className="af-page">
      <AfHeader onRefresh={load} busy={busy} />

      <div className="af-title">
        <h1>Programme d'affiliation</h1>
        <p>Partagez et gagnez 15% sur chaque achat</p>
      </div>

      <div className="af-scroll">
        <Error>{error}</Error>
        <Success>{msg}</Success>

        {/* ---------- Lien de parrainage ---------- */}
        <div className="af-card af-card-strong">
          <div className="af-card-head">
            <span className="af-head-left"><Icon.share /> Votre lien de parrainage</span>
            <span className="af-code">Code: {data.code}</span>
          </div>
          <div className="af-card-body">
            <div className="af-link-row">
              <input className="af-link-input" readOnly value={data.link} onFocus={(e) => e.target.select()} />
              <button className="af-copy" onClick={copy}>
                {copied ? <><Icon.check /> Copié</> : <><Icon.copy /> Copier</>}
              </button>
            </div>
            <p className="af-hint">Partagez ce lien avec vos amis. Ils doivent s'inscrire en utilisant ce lien.</p>
          </div>
        </div>

        {/* ---------- 4 stats ---------- */}
        <div className="af-stats">
          <Stat icon={<Icon.share />} label="Parrainages" value={st.total || 0} sub="Inscriptions totales" />
          <Stat icon={<Icon.users />} label="Achats" value={st.active || 0} sub="Conversions réussies" />
          <Stat icon={<Icon.dollar />} label="Total gagné" value={money(st.earned_cents || 0)} sub="Tous les temps" />
          <Stat icon={<Icon.dollar />} label="Disponible" value={money(available)}
            sub="Prêt pour le retrait" strong />
        </div>

        {/* ---------- Demande de paiement ---------- */}
        <div className="af-card">
          <div className="af-card-head">
            <span className="af-head-left"><Icon.dollar /> Demande de paiement</span>
            <span className="af-min">Min: {minLabel}</span>
          </div>
          <div className="af-card-body">
            <p className="af-payout-text">
              Pour retirer vos gains, contactez l'admin sur Snapchat avec votre nom d'utilisateur.
            </p>
            {canRequest ? (
              <button className="af-pay" onClick={() => setShowPayout(true)}>
                <Icon.dollar /> Demander un paiement
              </button>
            ) : (
              <button className="af-pay" disabled>
                <Icon.lock /> Minimum {minLabel} requis
              </button>
            )}
            <p className="af-interac">
              Paiements manuels par <strong>Interac e-Transfer</strong> — minimum {minLabel} requis.
            </p>
          </div>
        </div>

        {/* ---------- Historique des demandes ---------- */}
        <div className="af-card">
          <div className="af-card-head">
            <span className="af-head-left"><Icon.calendar /> Historique des demandes</span>
            <span className="af-count">{payouts.length} demande(s)</span>
          </div>
          <div className="af-card-body">
            {payouts.length === 0 ? (
              <p className="af-hint">Aucune demande de paiement pour le moment.</p>
            ) : (
              <div className="af-list">
                {payouts.map((p) => (
                  <div key={p.id} className="af-list-row">
                    <div>
                      <div className="af-list-amount">{money(p.amount_cents)}</div>
                      <div className="af-hint">Demandé le {new Date(p.at).toLocaleDateString("fr-FR")}</div>
                    </div>
                    <span className={`pill ${p.status === "paid" ? "green" : p.status === "rejected" ? "gray" : "blue"}`}>
                      {p.status === "paid" ? "Payé" : p.status === "rejected" ? "Annulé" : "En attente"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ---------- Parrainages récents ---------- */}
        <div className="af-card">
          <div className="af-card-head">
            <span className="af-head-left"><Icon.users /> Parrainages récents</span>
            <span className="af-count">{data.referrals?.length || 0} total</span>
          </div>
          <div className="af-card-body">
            {!data.referrals?.length ? (
              <p className="af-hint">Partagez votre lien pour voir apparaître vos parrainages ici.</p>
            ) : (
              <div className="af-list">
                {data.referrals.map((r, i) => (
                  <div key={i} className="af-list-row">
                    <div>
                      <div className="af-list-name">{r.name}</div>
                      <div className="af-hint">{new Date(r.at).toLocaleDateString("fr-FR")}</div>
                    </div>
                    <span className="pill green">+{money(r.earned_cents)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ---------- Comment ça marche ---------- */}
        <div className="af-card">
          <div className="af-card-head">
            <span className="af-head-left"><Icon.help /> Comment ça marche?</span>
          </div>
          <div className="af-card-body">
            <ul className="af-bullets">
              <li><span className="af-dot">•</span><span>Partagez votre lien unique avec vos amis</span></li>
              <li><span className="af-dot">•</span><span>Gagnez <strong>15%</strong> sur chaque achat qu'ils effectuent</span></li>
              <li><span className="af-dot">•</span><span>Retirez vos gains dès que vous atteignez <strong>{minLabel}</strong></span></li>
              <li><span className="af-dot">•</span><span>Choisissez le montant de chaque demande (min <strong>{minLabel}</strong>). Il est déduit du solde disponible, vous pouvez donc faire plusieurs demandes.</span></li>
              <li><span className="af-dot">•</span><span>Paiements manuels par Interac e-Transfer</span></li>
            </ul>
          </div>
        </div>

        <div className="af-footer">Version 1.0.0 • All rights reserved</div>
      </div>

      {/* ---------- Modale demande de paiement ---------- */}
      {showPayout && (
        <div className="modal-backdrop" onClick={() => setShowPayout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowPayout(false)}>✕</button>
            <h3 style={{ color: "var(--brand)", marginTop: 0 }}>Demande de paiement</h3>
            <form onSubmit={requestPayout}>
              <div className="field">
                <label>Nom d'utilisateur Snapchat</label>
                <div className="input-wrap">
                  <input value={snap} onChange={(e) => setSnap(e.target.value)}
                    placeholder="votre_snapchat" required autoFocus />
                </div>
              </div>
              <div className="field">
                <label>Montant (CAD) — min {minLabel}</label>
                <div className="input-wrap">
                  <input type="number" step="0.01" min="1" value={amount}
                    onChange={(e) => setAmount(e.target.value)} required placeholder="0.00" />
                </div>
              </div>
              <p className="hint" style={{ marginBottom: 14 }}>
                L'admin vous contactera sur Snapchat pour finaliser le paiement.
              </p>
              <div className="modal-actions">
                <button type="button" className="btn modal-cancel"
                  onClick={() => { setShowPayout(false); setAmount(""); setSnap(""); }}>
                  Annuler
                </button>
                <button type="submit" className="btn" disabled={busy}>
                  {busy ? "Envoi..." : "Envoyer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}

/** Bandeau logo RTC + bouton actualiser (identique à l'original) */
function AfHeader({ onRefresh, busy }) {
  return (
    <div className="af-logobar">
      <img src="/assets/rtclogo.png" alt="RTC" />
      <button className="af-refresh" onClick={onRefresh} aria-label="Actualiser">
        <Icon.rotate />
      </button>
    </div>
  );
}

function Stat({ icon, label, value, sub, strong }) {
  return (
    <div className={`af-stat ${strong ? "strong" : ""}`}>
      <div className="af-stat-row">
        <span className="af-stat-ic">{icon}</span>
        <span className="af-stat-label">{label}</span>
      </div>
      <div className="af-stat-value">{value}</div>
      <div className="af-stat-sub">{sub}</div>
    </div>
  );
}
