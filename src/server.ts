import "./lib/error-capture";

import { legacyRedirectTarget } from "./lib/canonical-host";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { getMinBuild, isOutdatedClient } from "./lib/min-build.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Ancien lien gratuit *.workers.dev : redirection définitive vers le domaine officiel, avant tout autre traitement.
    const legacy = legacyRedirectTarget(request.url);
    if (legacy) return new Response(null, { status: 301, headers: { location: legacy } });
    // Numéro de build minimum (lu par le téléphone à l'ouverture pour proposer la mise à jour).
    if (new URL(request.url).pathname === "/api/min-build") {
      return new Response(JSON.stringify({ min: await getMinBuild() }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    // Notifications push (appli fermée) : clé publique, abonnement, envoi de la mise à jour (administrateur).
    if (new URL(request.url).pathname.startsWith("/api/push/")) {
      const { handlePush } = await import("./lib/push-api.server");
      return handlePush(request);
    }
    // Règlement automatique des coupons terminés (appelé par Supabase Cron et par l'application).
    if (new URL(request.url).pathname === "/api/settle") {
      const { handleSettle } = await import("./lib/settle.server");
      return handleSettle();
    }
    // Diagnostic technique (IA, Telegram, clés) : réservé à qui connaît DIAG_KEY.
    if (new URL(request.url).pathname === "/api/diag") {
      const { handleDiag } = await import("./lib/diag.server");
      return handleDiag(request);
    }
    // Mise à jour souple : un client dont le build est inférieur au minimum de la base n'accède plus à l'API.
    if (await isOutdatedClient(request)) {
      return new Response(JSON.stringify({ error: "update_required" }), { status: 426, headers: { "content-type": "application/json" } });
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
