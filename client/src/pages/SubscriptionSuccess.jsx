import { Link } from "react-router-dom";
import { Icon } from "../components.jsx";

/** /subscription-success — sans barres, carte centrée 448px (relevé original) */
export function SubscriptionSuccess() {
  return (
    <div className="standalone success-page">
      <div className="success-card">
        <div className="success-icon">
          <Icon.checkBig width={40} height={40} />
        </div>
        <h1>Paiement confirmé</h1>
        <p>Votre paiement a été traité. L'accès sera activé sous peu.</p>
        <a href="/" className="success-home">Retour à l'accueil</a>
      </div>
    </div>
  );
}

/** /subscription-cancelled — sans barres, carte blanche + encadré info */
export function SubscriptionCancelled() {
  return (
    <div className="standalone cancelled-page">
      <div className="cancelled-card">
        <div className="cancelled-icon">
          <Icon.circleX width={32} height={32} />
        </div>
        <div className="cancelled-head">
          <h1>Paiement annulé</h1>
          <p>Aucun montant n'a été débité</p>
        </div>
        <div className="cancelled-info">
          <div className="cancelled-info-row">
            <Icon.info width={20} height={20} />
            <div>
              <p className="ci-title">Pas de souci !</p>
              <p className="ci-text">Vous pouvez réessayer quand vous voulez ou continuer à utiliser l'application.</p>
            </div>
          </div>
        </div>
        <div className="cancelled-actions">
          <Link to="/store" className="cbtn primary"><Icon.rotate /> Réessayer</Link>
          <Link to="/" className="cbtn"><Icon.back width={16} height={16} /> Retour à l'accueil</Link>
        </div>
        <div className="cancelled-help">
          Besoin d'aide ? <Link to="/more">Contactez-nous</Link>
        </div>
      </div>
    </div>
  );
}
