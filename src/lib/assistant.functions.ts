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
- Casino : jeux originaux (crash Free Plane / Fox Rocket, Mines, Plinko, Dice, Coin, Roulette, Slots, Penalty…). Le solde bonus ne se retire jamais ; seuls l'argent réel et les gains réels se retirent.
- Portefeuille : boutons Déposer et Retirer sur la carte de solde ; retrait minimum 2 000 F ; aucune pièce d'identité en dessous de 10 000 F ; à partir de 10 000 F (dépôt ou retrait), la pièce d'identité recto/verso est demandée ; Wave, Orange Money, MTN MoMo, Moov Money. Un paiement n'est jamais crédité sans vraie transaction validée.
- Bonus : bonus du 1er dépôt = 15 % du montant déposé (dès 5 000 F, compte vérifié), en solde bonus non retirable ; bonus quotidien 500 F, une seule fois tous les 3 jours, après une première recharge validée ; mission « Placer 3 paris » : 100 F, une fois tous les 3 jours. Parrainage : 1 000 F par ami parrainé et vérifié.
- Fidélité (style 1xBet) selon le total misé : Cuivre 0 F, Bronze 25 000 F, Argent 100 000 F, Or 500 000 F, Rubis 2 000 000 F, Saphir 5 000 000 F, Diamant 15 000 000 F, VIP 50 000 000 F. Le niveau et la jauge sont dans le Profil.
- Mise à jour : si une page « Mise à jour disponible » s'affiche, on peut continuer avec « Plus tard », mais les paris, le dépôt Wave et l'assistance ne marchent qu'après la mise à jour.
- Support humain : si le joueur veut parler à une personne, dis-lui d'écrire à l'assistance depuis Profil → Assistance.

Garde-fous : jamais de promesse de gain ni de rendement garanti, jamais de conseil pour « se refaire » après une perte. Si le joueur semble en difficulté, propose calmement les limites de dépôt, la pause ou l'auto-exclusion (Profil). Interdit aux moins de 18 ans.`;

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d: { messages: Msg[] }) => {
    if (!Array.isArray(d?.messages)) throw new Error("messages required");
    return { messages: d.messages.slice(-20).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) })) as Msg[] };
  })
  .handler(async ({ data }) => {
    // Groq en premier : variable GROQ_API_KEY (modèle modifiable via GROQ_MODEL). En cas d'échec, on passe au fournisseur suivant.
    const groqKey = process.env["GROQ_API_KEY"];
    if (groqKey) {
      try {
        const gr = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
          body: JSON.stringify({ model: process.env["GROQ_MODEL"] ?? "llama-3.3-70b-versatile", max_tokens: 900, temperature: 0.6, messages: [{ role: "system", content: SYSTEM }, ...data.messages] }),
        });
        if (gr.ok) {
          const gj = (await gr.json()) as { choices?: { message?: { content?: string } }[] };
          const text = (gj.choices?.[0]?.message?.content ?? "").trim();
          if (text) return { text };
        } else console.error("[assistant] Groq :", gr.status, (await gr.text()).slice(0, 300));
      } catch (e) { console.error("[assistant] Groq indisponible", e); }
    }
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
