import "../lib/version-guard";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { StoreProvider } from "../lib/store";
import { AuthProvider, useAuth } from "../lib/auth";
import { AppShell } from "../components/fg/AppShell";
import { LoginGate } from "../components/fg/LoginGate";
import { NoticeBar } from "../components/fg/NoticeBar";
import { AccountScope } from "../components/fg/AccountScope";
import { LaunchScreen } from "../components/fg/LaunchScreen";
import { BroadcastCenter } from "@/components/fg/BroadcastCenter";
import { BannedScreen, isBanned } from "@/components/fg/BannedScreen";
import { Logo } from "@/components/fg/Logo";
import { NewAccountWelcome } from "../components/fg/NewAccountWelcome";
import { InstallGate } from "../components/fg/InstallGate";
import { UpdateNotifier } from "../components/fg/UpdateNotifier";
import { RefClaim } from "../components/fg/RefClaim";
import { Toaster } from "../components/ui/sonner";
import { Festive } from "../components/fg/Festive";
import { THEME_BOOT_SCRIPT } from "../lib/theme";
import { UI_SCALE_BOOT_SCRIPT, watchUiScale } from "../lib/ui-scale";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page introuvable</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page n’existe pas ou a été déplacée.
 </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Retour à l’accueil
 </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // Après une mise en ligne, un ancien fichier peut manquer : on recharge une seule fois.
    try { if (!sessionStorage.getItem("fg-reloaded")) { sessionStorage.setItem("fg-reloaded", "1"); window.location.reload(); } } catch { /* ignore */ }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Cette page n’a pas pu s’afficher
 </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Réessayez ou revenez à l’accueil pour continuer.
 </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Réessayer
 </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Retour à l’accueil
 </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { title: "Christmas Free Gain — Paris sportifs & casino" },
      { name: "description", content: "Paris sportifs, casino original et bonus en F CFA." },
      { property: "og:title", content: "Christmas Free Gain — Paris sportifs & casino" },
      { property: "og:description", content: "Paris sportifs, casino original et bonus en F CFA." },
      { name: "theme-color", content: "#0b0b0c" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Christmas Free Gain" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "format-detection", content: "telephone=no" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
          ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico?v=77", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=77" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap" },
    ],
    // Applique la couleur choisie avant le premier affichage (pas d'éclair blanc ou noir).
    scripts: [{ children: THEME_BOOT_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className="dark" data-theme="noir" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: UI_SCALE_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {/* Rideau de démarrage : prolonge le splash Android jusqu'à ce que l'intro ou la page soit prête. */}
        <style>{"#fg-boot{position:fixed;inset:0;z-index:9999;background:#141416;display:grid;place-items:center;animation:fg-boot-max 0s 9s forwards}#fg-boot img{width:66vw;max-width:260px;border-radius:30%}html[data-booted] #fg-boot{opacity:0;visibility:hidden;transition:opacity .25s .35s,visibility 0s .6s}@keyframes fg-boot-max{to{visibility:hidden}}"}</style>
        <div id="fg-boot" aria-hidden="true"><img src="/icon-512.png" alt="" /></div>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Un compte banni ne voit rien du site : seulement la page de bannissement (et l'assistance pour demander le retour du compte). */
function BanGate() {
  const { session, profile, profileChecked } = useAuth();
  const path = useRouterState({ select: (st) => st.location.pathname });
  // Sécurité : si le réseau est trop lent pour lire le profil, on n'attend pas plus de 8 s.
  const [giveUp, setGiveUp] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setGiveUp(true), 8000); return () => window.clearTimeout(t); }, []);
  if (session && !profileChecked && !giveUp) {
    return <div className="flex min-h-screen items-center justify-center bg-background" aria-busy="true"><span className="animate-pulse opacity-60"><Logo size={56} /></span></div>;
  }
  if (session && isBanned(profile?.status)) {
    // La page de mise à jour s'affiche aussi chez les comptes bannis (tous les appareils doivent passer en dernière version).
    return <>{path === "/assistant" || path.startsWith("/assistant/") ? <Outlet /> : <BannedScreen />}<UpdateNotifier /></>;
  }
  return (
    <>
      <NoticeBar /><AccountScope /><LoginGate><AppShell>
        <Outlet />
      </AppShell></LoginGate>
      <Festive />
      <NewAccountWelcome />
      <LaunchScreen />
      <BroadcastCenter />
      <InstallGate />
      <UpdateNotifier />
      <RefClaim />
    </>
  );
}

function RootComponent() {
  useEffect(() => watchUiScale(), []); // taille de l'application choisie dans Mon compte
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <StoreProvider>
        <AuthProvider>
          <BanGate />
        </AuthProvider>
        <Toaster position="top-center" />
      </StoreProvider>
    </QueryClientProvider>
  );
}
