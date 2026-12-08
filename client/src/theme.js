// ============================================================
// Thème : TOUJOURS bleu (palette d'origine GhostPass).
// La bascule orange de nuit (20h00 → 7h00) a été retirée sur
// demande : on s'assure simplement que la classe .theme-night
// n'est jamais posée sur <html>.
// ============================================================

export function isNight() {
  return false; // plus de mode nuit
}

export function applyTheme() {
  document.documentElement.classList.remove("theme-night");
  return false;
}

export function initTheme() {
  applyTheme();
}
