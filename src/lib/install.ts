/** Installation facultative : l'invitation à installer n'est montrée qu'une fois, puis le site fonctionne normalement. */
export const INSTALL_SKIP = "freegain:install-skip";
export const isInstalledApp = () =>
  typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
export const installSkipped = () => { try { return !!(sessionStorage.getItem(INSTALL_SKIP) || localStorage.getItem(INSTALL_SKIP)); } catch { return true; } };
export const skipInstall = () => { try { sessionStorage.setItem(INSTALL_SKIP, "1"); localStorage.setItem(INSTALL_SKIP, "1"); } catch { /* ignore */ } };
/** Vrai tant que le visiteur du site n'a ni installé l'application ni choisi de continuer sur le site. */
export const shouldInviteInstall = () => typeof window !== "undefined" && !isInstalledApp() && !installSkipped() && window.self === window.top;
