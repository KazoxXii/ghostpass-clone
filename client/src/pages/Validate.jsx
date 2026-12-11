import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api.js";
import { Icon } from "../components.jsx";

/** Page autonome /v/:data — structure exacte relevée sur l'original
 *  (header fantôme 52px + main centré 320px + footer blanc promo) */
export default function Validate() {
  const { data } = useParams();
  const [state, setState] = useState("loading");
  const [ticket, setTicket] = useState(null);

  useEffect(() => {
    api.validateLink(data)
      .then((r) => {
        setTicket(r.ticket || null);
        setState(r.valid ? "valid" : "invalid");
      })
      .catch(() => setState("invalid"));
  }, [data]);

  return (
    <div className="val-page">
      <header className="val-header">
        <span className="val-logo">Nono<span>Pass</span></span>
      </header>

      <main className="val-main">
        <div className="val-body">
          {state === "loading" && (
            <>
              <div className="spinner" />
              <p style={{ marginTop: 16, fontSize: 14, color: "#6b7280" }}>Vérification en cours...</p>
            </>
          )}
          {state === "invalid" && (
            <>
              <div className="val-circle">
                <Icon.circleAlert width={32} height={32} style={{ color: "#9ca3af" }} />
              </div>
              <h1>Lien invalide</h1>
              <p>Cette vidéo n'existe plus ou le lien a été modifié. Demande à ton ami de le renvoyer.</p>
            </>
          )}
          {state === "valid" && (
            <>
              <div className="val-circle">
                <Icon.checkBig width={32} height={32} style={{ color: "#16a34a" }} />
              </div>
              <h1>Billet valide</h1>
              <p>
                {ticket?.granted_by === "admin" || ticket?.product_id === "admin-pass"
                  ? (/RTC/i.test(ticket?.title || "") ? "RTC - 1 passage - Général" : "STLévis - Mensuel - Régulier")
                  : ticket?.title} — {ticket?.count} passage{ticket?.count > 1 ? "s" : ""}
              </p>
            </>
          )}
        </div>
      </main>

      <footer className="val-footer">
        <div className="val-promo">
          <div className="val-promo-head">
            <div className="val-promo-title">Tu veux l'expérience complète ?</div>
            <p className="val-promo-text">
              Ici c'est juste une vidéo. Crée ton compte pour l'app au complet, avec les vrais billets RTC{" "}
              <strong>et les passes STLévis</strong>.
            </p>
          </div>
          <a href="/register" className="val-promo-link">
            <button type="button" className="val-cta">
              Créer un compte
              <Icon.arrowRight width={16} height={16} />
            </button>
          </a>
        </div>
      </footer>
    </div>
  );
}
