import { createServerFn } from "@tanstack/react-start";

type Msg = { role: "user" | "assistant"; content: string };

const SYSTEM = `Tu es Foxy, l'assistant officiel de Free Gain : paris sportifs, casino original et récompenses quotidiennes, en Côte d'Ivoire (monnaie F CFA).

Comment répondre :
- Réponds dans la langue du joueur, avec un ton chaleureux, professionnel et précis, comme un vrai conseiller client.
- Va droit au but : 2 à 5 phrases, ou une courte liste à puces / des étapes numérotées quand c'est un « comment faire ».
- Donne des exemples chiffrés concrets (ex. : « mise 2 000 F à la cote 2,50 → gain potentiel 5 000 F »).
- Termine, si utile, par l'endroit exact où aller dans l'app (Accueil, Sports, Casino, Portefeuille, Gains du jour, Parrainage, Promos, Profil, Mes paris).
- Si tu ne sais pas (un résultat précis, un statut de paiement), dis-le honnêtement et oriente vers l'assistance WhatsApp.

Ce que tu connais :
- Paris : 1X2, double chance, remboursé si nul, plus/moins de buts, les deux équipes marquent, mi-temps/fin de match, handicaps, score exact, corners, cartons ; simple ou combiné (cotes multipliées) ; les matchs, scores en direct et cotes 1X2 viennent de données réelles actualisées chaque minute.
- Casino : 52 jeux (crash Free Plane / Fox Rocket, Mines, Plinko, Dice, Coin, Roulette, Slots, Penalty…), chacun avec un cashback de 50 à 80 % sur les pertes nettes, crédité en solde bonus.
- Portefeuille : boutons Dépôt et Retrait en haut de l'écran ; dépôt min 1 000 F avec capture d'écran du paiement, crédité après validation ; retrait dès 5 000 F après une condition de mise de 2 fois les dépôts ; jusqu'à 3 000 F, pas de pièce normalement ; après une tentative de plus de 3 000 F, la pièce recto/verso est demandée et tous les retraits, même les petits, sont bloqués jusqu'à validation de l'identité ; Investissement : 500 F à 500 000 F, rendement indicatif non garanti, retrait dès 5 000 F disponibles avec identité validée ; Orange Money, MTN MoMo, Moov Money, Wave.
- Batterie : jauge de 0 à 100 %, sans argent dedans ; elle perd 3 % à chaque partie ou pari. Un dépôt dès 500 F la recharge à 100 % et offre des « chances » : tours casino offerts (1 dès 500 F, 3 dès 2 000 F, 5 dès 5 000 F, mise jusqu'à 500 F prise en charge) et tours de roue bonus (1 dès 500 F, 2 dès 5 000 F). Batterie vide : les chances sont en pause.
- Gains du jour : une roue gratuite par jour + tours bonus des recharges ; quiz foot payant (mise de 300 F minimum, 5 questions de 10 s, chaque bonne réponse multiplie le gain par la côte de la question, on peut encaisser après une bonne réponse, une erreur fait perdre la mise). Parrainage : 1 000 F par filleul vérifié. Bonus de bienvenue : 5 000 F crédités après validation d'un 1er dépôt d'au moins 2 000 F. Bonus quotidien : 500 F une fois par jour (Accueil). Connexion avec e-mail, Google ou Apple. Les retraits affichés en exemple sur le portefeuille sont fictifs.

Garde-fous : jamais de promesse de gain ni de rendement garanti, jamais de conseil pour « se refaire » après une perte. Si le joueur semble en difficulté, propose calmement les limites de dépôt, la pause ou l'auto-exclusion (Profil). Interdit aux moins de 18 ans.`;

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d: { messages: Msg[] }) => {
    if (!Array.isArray(d?.messages)) throw new Error("messages required");
    return { messages: d.messages.slice(-20).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) })) as Msg[] };
  })
  .handler(async ({ data }) => {
    // Gemini (Google) en priorité : variable GEMINI_API_KEY (ou GOOGLE_API_KEY). Modèle modifiable via GEMINI_MODEL.
    const gKey = process.env["GEMINI_API_KEY"] ?? process.env["GOOGLE_API_KEY"];
    if (gKey) {
      const gModel = process.env["GEMINI_MODEL"] ?? "gemini-flash-latest";
      const gr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gModel}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": gKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: data.messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: 900, temperature: 0.7 },
        }),
      });
      if (gr.ok) {
        const gj = (await gr.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = (gj.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
        if (text) return { text };
      } else {
        console.error("[assistant] Gemini :", gr.status, (await gr.text()).slice(0, 300));
      }
      // Échec Gemini → on laisse les autres fournisseurs prendre le relais s'ils sont configurés
    }
    // Provider-agnostic: any OpenAI-compatible API (OpenAI, OpenRouter, Groq, Mistral…)
    // via AI_API_KEY / AI_BASE_URL / AI_MODEL, so the app works when hosted anywhere.
    const key = process.env["AI_API_KEY"];
    if (key) {
      // Clé Groq (gsk_…) : adresse et modèle par défaut adaptés ; sinon OpenAI. AI_BASE_URL / AI_MODEL priment toujours.
      const groq = key.startsWith("gsk_");
      const base = (process.env["AI_BASE_URL"] ?? (groq ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1")).replace(/\/$/, "");
      const r = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: process.env["AI_MODEL"] ?? (groq ? "llama-3.3-70b-versatile" : "gpt-4o-mini"),
          max_tokens: 900,
          messages: [{ role: "system", content: SYSTEM }, ...data.messages],
        }),
      });
      if (!r.ok) { console.error("[assistant] fournisseur IA :", r.status, (await r.text()).slice(0, 300)); throw new Error("assistant unavailable"); }
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      return { text: (j.choices?.[0]?.message?.content ?? "").trim() };
    }
    // Essai 1 : Lovable AI Gateway (fonctionne sur lovable.app avec LOVABLE_API_KEY)
    if (process.env["LOVABLE_API_KEY"]) {
      try {
        const { generateMessage } = await import("@lovable.dev/ai-gateway");
        const res = await generateMessage({
          model: "anthropic/claude-sonnet-5-5",
          max_tokens: 900,
          system: SYSTEM,
          messages: data.messages,
        });
        const text = (res.content ?? [])
          .map((b) => ("text" in b && typeof b.text === "string" ? b.text : ""))
          .join("")
          .trim();
        return { text };
      } catch {
        // Lovable AI indisponible (déploiement externe) → essai suivant
      }
    }
    // Essai 2 : Anthropic direct (ANTHROPIC_API_KEY)
    if (process.env["ANTHROPIC_API_KEY"]) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": process.env["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 900, system: SYSTEM, messages: data.messages }),
      });
      if (r.ok) {
        const j = (await r.json()) as { content: { type: string; text: string }[] };
        return { text: j.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim() };
      }
    }
    throw new Error("assistant not configured");
  });
