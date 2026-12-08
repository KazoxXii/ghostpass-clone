import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { initTheme } from "./theme.js";
import "./styles.css";

initTheme(); // toujours bleu (la bascule orange de nuit a été retirée)

// PWA : enregistre le service worker → le site s'installe en « application »
// (Ajouter sur l'écran d'accueil / Installer l'application)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
