import { Link } from "react-router-dom";
import { Icon, Button } from "../components.jsx";

export default function Forbidden() {
  return (
    <div className="center-box">
      <div className="icon-circle red"><Icon.lock width={48} height={48} /></div>
      <h2 className="center-title">Accès Interdit</h2>
      <p className="center-text">
        You do not have permission to access this page. Please contact an administrator.
      </p>
      <Link to="/"><Button><Icon.home /> Retour à l'accueil</Button></Link>
    </div>
  );
}
