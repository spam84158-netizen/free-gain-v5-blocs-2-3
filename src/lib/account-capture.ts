/**
 * Capture du compte d'un joueur, générée par l'APPLICATION (jamais par le joueur) quand l'administrateur accepte un dépôt.
 * Dessinée sur un canvas dans le navigateur de l'administrateur : aucune bibliothèque, aucune donnée envoyée ailleurs.
 * La capture d'écran du paiement que le joueur envoie au dépôt n'est pas concernée : elle reste telle quelle.
 */
import { fmtF } from "./format";

export type AccountCaptureData = {
  depositId: string;
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  method: string;
  reference: string | null;
  amount: number;
  fee: number;
  net: number;
  /** « Compte de jeu », « Recharge batterie » ou « Investissement (90 j) ». */
  destination: string;
  balance: number | null;
  bonus: number | null;
  /** Date d'acceptation du dépôt (ISO) ; vide si inconnue. */
  acceptedAt: string | null;
  /** Date de création de l'image (ISO). */
  generatedAt: string;
  /** true : image refaite plus tard (solde ACTUEL) ; false : prise au moment de l'acceptation. */
  live: boolean;
};

/** Emplacement de l'image dans le dossier privé « proofs » (dossier de l'administrateur : seul lui peut y écrire). */
export const accountCapturePath = (adminId: string, depositId: string) => `${adminId}/compte-${depositId}.png`;

export const purposeLabel = (purpose: string | null | undefined, days?: number | null) =>
  purpose === "battery" ? "Recharge batterie" : purpose === "invest" ? `Investissement${days ? ` (${days} j)` : ""}` : "Compte de jeu";

export function accountCaptureFileName(d: Pick<AccountCaptureData, "name" | "depositId">) {
  const slug = d.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "joueur";
  return `compte-${slug}-${d.depositId.slice(0, 8)}.png`;
}

const dateFr = (iso: string | null) => {
  if (!iso) return "—";
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? "—" : t.toLocaleString("fr-FR");
};

/** Lignes du tableau de la capture (libellé, valeur). */
export function captureRows(d: AccountCaptureData): [string, string][] {
  return [
    ["Réseau", d.method || "—"],
    ["Numéro du joueur", d.phone || "—"],
    ["Référence", d.reference || "—"],
    ["Montant envoyé", fmtF(d.amount)],
    ["Commission", `− ${fmtF(d.fee)}`],
    ["Montant crédité", fmtF(d.net)],
    ["Destination", d.destination],
    ["Dépôt accepté le", dateFr(d.acceptedAt)],
  ];
}

const INK = "#211c18";
const CREAM = "#fcf5e4";
const YELLOW = "#f5d33f";
const GREEN = "#3fc88a";
const GREEN_TEXT = "#16875a";
const MUTED = "#6f665c";
const LINE = "#ddd3bd";
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Coupe le texte avec « … » s'il dépasse la largeur donnée. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

/** Dessine la capture (540 × 820, rendue en 1080 × 1640 pour rester nette) et la rend en PNG. */
export async function drawAccountCapture(d: AccountCaptureData): Promise<Blob> {
  const W = 540, H = 820, S = 2, PAD = 20;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Impossible de créer l'image sur cet appareil.");
  ctx.scale(S, S);
  ctx.textBaseline = "alphabetic";

  // Fond
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, W, H);

  // En-tête
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, 104);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 104, W, 6);
  ctx.fillStyle = CREAM;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText("FREE GAIN", PAD, 46);
  ctx.globalAlpha = 0.8;
  ctx.font = `500 14px ${FONT}`;
  ctx.fillText("Capture du compte du joueur", PAD, 72);
  ctx.globalAlpha = 1;
  ctx.font = `800 11px ${FONT}`;
  const pill = "DÉPÔT ACCEPTÉ";
  const pw = ctx.measureText(pill).width + 26;
  ctx.fillStyle = GREEN;
  roundRect(ctx, W - PAD - pw, 30, pw, 26, 13);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText(pill, W - PAD - pw + 13, 47);

  // Joueur
  let y = 130;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, PAD, y, W - PAD * 2, 100, 16);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = YELLOW;
  ctx.beginPath();
  ctx.arc(PAD + 16 + 28, y + 50, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `800 24px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText((d.name.trim()[0] ?? "?").toUpperCase(), PAD + 16 + 28, y + 59);
  ctx.textAlign = "left";
  const tx = PAD + 16 + 56 + 16;
  const tw = W - PAD - 16 - tx;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(fit(ctx, d.name, tw), tx, y + 38);
  ctx.fillStyle = MUTED;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText(fit(ctx, d.email ? `E-mail : ${d.email}` : "E-mail : non renseigné", tw), tx, y + 62);
  ctx.fillText(fit(ctx, `Numéro : ${d.phone || "—"}`, tw), tx, y + 82);

  // Solde
  y += 100 + 16;
  ctx.fillStyle = INK;
  roundRect(ctx, PAD, y, W - PAD * 2, 124, 16);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.globalAlpha = 0.75;
  ctx.font = `800 11px ${FONT}`;
  ctx.fillText(d.live ? "SOLDE ACTUEL DU COMPTE" : "SOLDE DU COMPTE APRÈS LE DÉPÔT", PAD + 20, y + 32);
  ctx.globalAlpha = 1;
  ctx.fillStyle = YELLOW;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(d.balance === null ? "—" : fmtF(d.balance), PAD + 20, y + 80);
  ctx.fillStyle = CREAM;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`Solde bonus : ${d.bonus === null ? "—" : fmtF(d.bonus)}`, PAD + 20, y + 106);

  // Détails du dépôt
  y += 124 + 16;
  const rows = captureRows(d);
  const rowH = 44;
  const boxH = rows.length * rowH + 8;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, PAD, y, W - PAD * 2, boxH, 16);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  rows.forEach(([k, v], i) => {
    const ry = y + 4 + i * rowH;
    const strong = k === "Montant crédité";
    if (i > 0) {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD + 16, ry);
      ctx.lineTo(W - PAD - 16, ry);
      ctx.stroke();
    }
    ctx.fillStyle = MUTED;
    ctx.font = `500 14px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(k, PAD + 16, ry + 28);
    ctx.fillStyle = strong ? GREEN_TEXT : INK;
    ctx.font = `${strong ? 800 : 700} ${strong ? 16 : 14}px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(fit(ctx, v, 300), W - PAD - 16, ry + 28);
  });
  ctx.textAlign = "left";

  // Pied de page
  y += boxH + 22;
  ctx.fillStyle = d.live ? "#9a5b00" : MUTED;
  ctx.font = `${d.live ? 700 : 500} 12px ${FONT}`;
  ctx.fillText(d.live ? "Capture refaite plus tard : le solde affiché est le solde ACTUEL." : "Image créée automatiquement par l'application à l'acceptation du dépôt.", PAD, y);
  ctx.fillStyle = MUTED;
  ctx.font = `500 11px ${FONT}`;
  ctx.fillText(`Dépôt ${d.depositId.slice(0, 8)} · Joueur ${d.userId.slice(0, 8)} · créée le ${dateFr(d.generatedAt)}`, PAD, y + 20);

  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Image non créée."))), "image/png"));
}
