import { NavLink, useNavigate, Navigate } from "react-router-dom";
import { session } from "../../api.js";
import { Icon } from "../../components.jsx";

const LINKS = [
  { to: "/admin/dashboard", label: "Dashboard", icon: <Icon.grid /> },
  { to: "/admin/users", label: "Users", icon: <Icon.users /> },
  { to: "/admin/analytics", label: "Analytics", icon: <Icon.chart /> },
  { to: "/admin/invites", label: "Invites", icon: <Icon.invite /> },
  { to: "/admin/credits", label: "Credits", icon: <Icon.dollar /> },
  { to: "/admin/affiliates", label: "Affiliates", icon: <Icon.heart /> },
  { to: "/admin/announcements", label: "Annonces", icon: <Icon.megaphone /> },
  { to: "/admin/disconnects", label: "Disconnects", icon: <Icon.activity /> },
  { to: "/admin/validation-colors", label: "Colors", icon: <Icon.palette /> },
  { to: "/admin/settings", label: "Settings", icon: <Icon.settings /> },
  { to: "/admin/fix", label: "Fix", icon: <Icon.alert /> },
];

export default function AdminLayout({ children }) {
  const navigate = useNavigate();
  const { user } = session.get() || {};

  // Pas de session du tout → connexion
  if (!user) return <Navigate to="/login" replace />;

  if (user?.role !== "admin") {
    return (
      <div className="app">
        <div className="bar-logo"><span className="rtc-text">RTC</span></div>
        <main className="content center">
          <div className="icon-circle red"><Icon.lock width={48} height={48} /></div>
          <h2 className="center-title">Accès Administrateur Requis</h2>
          <p className="center-text">You need administrator privileges to access this page.</p>
          <button className="btn" style={{ maxWidth: 280 }} onClick={() => navigate("/")}>
            <Icon.home /> Retour à l'accueil
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="app admin">
      <div className="bar-logo">
        <div className="rtc-logo"><span className="rtc-text">RTC</span></div>
      </div>
      <div className="bar-title">
        <button className="back-btn" onClick={() => navigate("/more")} aria-label="Retour">
          <Icon.back />
        </button>
        <h1>Administration</h1>
        <span style={{ marginLeft: "auto", fontSize: 13, opacity: 0.85 }}>{user?.name}</span>
      </div>

      <nav className="admin-nav">
        <div className="admin-nav-scroll">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `admin-chip ${isActive ? "active" : ""}`}>
              {l.icon} {l.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <main className="content admin-content">{children}</main>
    </div>
  );
}
