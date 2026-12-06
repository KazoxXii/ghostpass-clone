// ============================================================
// Thème automatique jour / nuit
//   Jour : bleu (palette d'origine GhostPass)  — 7h00 → 20h00
//   Nuit : orange (palette relevée sur la vidéo) — 20h00 → 7h00
// Ajoute/retire la classe .theme-night sur <html> ; les variables
// CSS --brand* sont redéfinies dans styles.css pour tout le reste
// (barres, boutons, titres, modales, ombres rgba, etc.).
// ============================================================

const NIGHT_START = 20; // à partir de 20h00 (inclus)
const NIGHT_END = 7; // jusqu'à 7h00 (exclus)

export function isNight(d = new Date()) {
  const h = d.getHours();
  return h >= NIGHT_START || h < NIGHT_END;
}

export function applyTheme() {
  const night = isNight();
  document.documentElement.classList.toggle("theme-night", night);
  return night;
}

export function initTheme() {
  applyTheme();
  // revérifie toutes les 30 s pour basculer pile à 20h00 / 7h00
  setInterval(applyTheme, 30000);
  window.addEventListener("focus", applyTheme);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) applyTheme();
  });
}
