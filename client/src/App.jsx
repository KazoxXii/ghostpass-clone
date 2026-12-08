import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { session, api } from "./api.js";
import { SessionCtx, CartProvider } from "./state.jsx";
import { LogoBar, TitleBar, BottomNav, Footer } from "./components.jsx";

// Pages publiques
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import Dev from "./pages/Dev.jsx";
import Validate from "./pages/Validate.jsx";
import { SubscriptionSuccess, SubscriptionCancelled } from "./pages/SubscriptionSuccess.jsx";
import NotFound from "./pages/NotFound.jsx";
import Forbidden from "./pages/Forbidden.jsx";

// Pages app
import Tickets from "./pages/Tickets.jsx";
import TicketDetail from "./pages/TicketDetail.jsx";
import Store from "./pages/Store.jsx";
import Cart from "./pages/Cart.jsx";
import More from "./pages/More.jsx";
import Profile from "./pages/Profile.jsx";
import Videos from "./pages/Videos.jsx";
import Affiliate from "./pages/Affiliate.jsx";
import Users from "./pages/Users.jsx";
import Colors from "./pages/Colors.jsx";

// Admin
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import AdminDashboard from "./pages/admin/Dashboard.jsx";
import AdminUsers from "./pages/admin/Users.jsx";
import AdminSettings from "./pages/admin/Settings.jsx";
import AdminInvites from "./pages/admin/Invites.jsx";
import AdminAnalytics from "./pages/admin/Analytics.jsx";
import AdminCredits from "./pages/admin/Credits.jsx";
import AdminAffiliates from "./pages/admin/Affiliates.jsx";
import AdminAnnouncements from "./pages/admin/Announcements.jsx";
import AdminDisconnects from "./pages/admin/Disconnects.jsx";
import AdminValidationColors from "./pages/admin/ValidationColors.jsx";
import AdminFix from "./pages/admin/Fix.jsx";

// Pages avec bandeaux (structure identique à l'original)
const BARS = ["/login", "/register", "/reset-password"];
// Pages autonomes, SANS barres
const STANDALONE = ["/subscription-success", "/subscription-cancelled", "/dev"];
// Pages app autonomes (bandeaux propres : accueil + vue de validation)
const APP_STANDALONE = (p) => p === "/" || p.startsWith("/ticket/");
// Pages app connues (le reste → 404 autonome)
const KNOWN_APP = ["/", "/cart", "/store", "/more", "/profile", "/videos", "/affiliate", "/users", "/colors", "/403"];

const PUBLIC_TITLES = {
  "/login": { title: "Connexion", back: "/" },
  "/register": { title: "Inscription", back: "/login" },
  "/reset-password": { title: "Reset Password", back: null },
};

function Protected({ children }) {
  return session.get() ? children : <Navigate to="/login" replace />;
}

/** Layout principal : bandeaux + contenu + nav basse */
function AppLayout({ children, title, noNav, hideBack }) {
  const loc = useLocation();
  const isHome = loc.pathname === "/";
  const showTitle = !isHome;
  return (
    <div className="app">
      <LogoBar />
      {showTitle && <TitleBar title={title || "NonoPass"} />}
      <main className={`content ${noNav ? "" : "with-nav"}`}>{children}</main>
      {!noNav && <BottomNav />}
      {!noNav && <Footer />}
    </div>
  );
}

/** Détermine le titre de la barre selon la route */
const TITLES = {
  "/cart": "Panier",
  "/store": "Boutique",
  "/more": "Plus",
  "/profile": "Mon compte",
  "/videos": "Vidéos",
  "/affiliate": "Affiliation",
  "/users": "Communauté",
  "/colors": "Couleurs",
  "/ticket": "Mon billet",
  "/403": "Accès refusé",
};

export default function App() {
  const loc = useLocation();
  const [user, setUser] = useState(session.get());
  // Pas d'écran de chargement si la session est déjà en mémoire :
  // l'app s'affiche tout de suite, /auth/me valide en arrière-plan.
  const [checking, setChecking] = useState(
    () => !!localStorage.getItem("np_token") && !session.get(),
  );

  // Restaure la session au chargement
  useEffect(() => {
    (async () => {
      if (localStorage.getItem("np_token")) {
        try {
          const r = await api.me();
          const s = session.get() || {};
          const merged = { ...s, user: r.user };
          session.set(merged);
          setUser(merged);
        } catch {
          session.clear();
          setUser(null);
        }
      }
      setChecking(false);
    })();
  }, []);

  const isBars = BARS.includes(loc.pathname);
  const isPureStandalone = STANDALONE.includes(loc.pathname) || loc.pathname.startsWith("/v/");
  const isAppStandalone = APP_STANDALONE(loc.pathname);
  const isStandalone = isPureStandalone || isAppStandalone;
  const isPublic = isBars || isPureStandalone;

  if (checking && !isPublic) {
    return (
      <div className="app">
        <LogoBar />
        <main className="content center">
          <div className="spinner" />
          <p style={{ color: "#6b7280", marginTop: 16 }}>Activation de votre accès...</p>
        </main>
      </div>
    );
  }

  // --- Pages autonomes : SANS barres (accueil, billet, success, /v/) ---
  if (isStandalone) {
    return (
      <SessionCtx.Provider value={{ user, setUser }}>
        <CartProvider>
          <Routes>
            <Route path="/" element={<Protected><Tickets /></Protected>} />
            <Route path="/ticket/:id" element={<Protected><TicketDetail /></Protected>} />
            <Route path="/subscription-success" element={<SubscriptionSuccess />} />
            <Route path="/subscription-cancelled" element={<SubscriptionCancelled />} />
            <Route path="/v/:data" element={<Validate />} />
            {/* /dev — page autonome « DEV - Check Pass Expiry » (sans barres, comme l'original) */}
            <Route path="/dev" element={<Dev />} />
          </Routes>
        </CartProvider>
      </SessionCtx.Provider>
    );
  }

  // --- Programme d'affiliation : page autonome (bandeau + titre propres) ---
  if (loc.pathname === "/affiliate") {
    return (
      <SessionCtx.Provider value={{ user, setUser }}>
        <CartProvider>
          <Routes>
            <Route path="/affiliate" element={<Protected><Affiliate /></Protected>} />
          </Routes>
        </CartProvider>
      </SessionCtx.Provider>
    );
  }

  // --- Pages publiques avec bandeaux (logo + titre + contenu centré) ---
  if (isBars) {
    const t = PUBLIC_TITLES[loc.pathname];
    return (
      <SessionCtx.Provider value={{ user, setUser }}>
        <CartProvider>
          <div className="app">
            <LogoBar />
            <TitleBar title={t.title} backHref={t.back} />
            <main className="content center">
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/reset-password" element={<ResetPassword />} />
              </Routes>
            </main>
          </div>
        </CartProvider>
      </SessionCtx.Provider>
    );
  }

  // --- Route inconnue : 404 autonome (sans barres) ---
  const isKnown =
    KNOWN_APP.includes(loc.pathname) ||
    loc.pathname.startsWith("/ticket/") ||
    loc.pathname.startsWith("/admin");
  if (!isKnown) {
    return (
      <SessionCtx.Provider value={{ user, setUser }}>
        <CartProvider>
          <NotFound />
        </CartProvider>
      </SessionCtx.Provider>
    );
  }

  const title = TITLES[loc.pathname] || (loc.pathname.startsWith("/ticket/") ? "Mon billet" : "NonoPass");

  // --- Routes admin ---
  if (loc.pathname.startsWith("/admin")) {
    return (
      <SessionCtx.Provider value={{ user, setUser }}>
        <CartProvider>
          <AdminLayout>
            <Routes>
              <Route path="/admin" element={<Protected><AdminDashboard /></Protected>} />
              <Route path="/admin/dashboard" element={<Protected><AdminDashboard /></Protected>} />
              <Route path="/admin/users" element={<Protected><AdminUsers /></Protected>} />
              <Route path="/admin/settings" element={<Protected><AdminSettings /></Protected>} />
              <Route path="/admin/invites" element={<Protected><AdminInvites /></Protected>} />
              <Route path="/admin/analytics" element={<Protected><AdminAnalytics /></Protected>} />
              <Route path="/admin/credits" element={<Protected><AdminCredits /></Protected>} />
              <Route path="/admin/affiliates" element={<Protected><AdminAffiliates /></Protected>} />
              <Route path="/admin/announcements" element={<Protected><AdminAnnouncements /></Protected>} />
              <Route path="/admin/disconnects" element={<Protected><AdminDisconnects /></Protected>} />
              <Route path="/admin/validation-colors" element={<Protected><AdminValidationColors /></Protected>} />
              <Route path="/admin/fix" element={<Protected><AdminFix /></Protected>} />
            </Routes>
          </AdminLayout>
        </CartProvider>
      </SessionCtx.Provider>
    );
  }

  // --- Routes app ---
  return (
    <SessionCtx.Provider value={{ user, setUser }}>
      <CartProvider>
        <AppLayout title={title}>
          <Routes>
            <Route path="/" element={<Protected><Tickets /></Protected>} />
            <Route path="/ticket/:id" element={<Protected><TicketDetail /></Protected>} />
            <Route path="/store" element={<Protected><Store /></Protected>} />
            <Route path="/cart" element={<Protected><Cart /></Protected>} />
            <Route path="/more" element={<Protected><More /></Protected>} />
            <Route path="/profile" element={<Protected><Profile /></Protected>} />
            <Route path="/videos" element={<Protected><Videos /></Protected>} />
            <Route path="/affiliate" element={<Protected><Affiliate /></Protected>} />
            <Route path="/users" element={<Protected><Users /></Protected>} />
            <Route path="/colors" element={<Protected><Colors /></Protected>} />
            <Route path="/403" element={<Forbidden />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AppLayout>
      </CartProvider>
    </SessionCtx.Provider>
  );
}
