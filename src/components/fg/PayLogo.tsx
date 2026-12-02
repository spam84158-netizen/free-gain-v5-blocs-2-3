// Brand marks for payment methods. Card/wallet brands load from Simple Icons;
// African mobile-money brands are drawn in their official colours.
const si = (slug: string, color?: string) => `https://cdn.simpleicons.org/${slug}${color ? `/${color}` : ""}`;

type Mark = { bg: string; node: React.ReactNode };
const marks: Record<string, Mark> = {
  orange: { bg: "#000000", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#000" /><rect x="6" y="22" width="12" height="12" fill="#FF7900" /><text x="20" y="18" fontFamily="Arial" fontWeight="700" fontSize="7.5" fill="#fff" textAnchor="middle">orange</text></svg> },
  mtn: { bg: "#FFCB05", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#FFCB05" /><ellipse cx="20" cy="20" rx="16" ry="10" fill="none" stroke="#000" strokeWidth="2.2" /><text x="20" y="23.5" fontFamily="Arial Black,Arial" fontWeight="900" fontSize="10" fill="#000" textAnchor="middle">MTN</text></svg> },
  moov: { bg: "#0066B3", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#fff" /><rect y="27" width="40" height="13" fill="#F58220" /><text x="20" y="22" fontFamily="Arial" fontWeight="800" fontStyle="italic" fontSize="11" fill="#0066B3" textAnchor="middle">moov</text><text x="20" y="36.5" fontFamily="Arial" fontWeight="700" fontSize="6" fill="#fff" textAnchor="middle">money</text></svg> },
  wave: { bg: "#1DC8F2", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#1DC8F2" /><ellipse cx="20" cy="22" rx="8" ry="11" fill="#1a1a1a" /><ellipse cx="20" cy="25" rx="5" ry="7.5" fill="#fff" /><circle cx="17.5" cy="16" r="1.3" fill="#fff" /><circle cx="22.5" cy="16" r="1.3" fill="#fff" /><path d="M18.3 19 L21.7 19 L20 21.5 Z" fill="#FFB400" /></svg> },
  celpaid: { bg: "#ffffff", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#fff" /><rect x="13" y="7" width="14" height="17" rx="2.5" fill="#3BA55C" /><rect x="15.5" y="10" width="9" height="6" rx="1" fill="#E8F5EC" /><text x="20" y="33" fontFamily="Arial" fontWeight="800" fontSize="8" fill="#3BA55C" textAnchor="middle">celpaid</text></svg> },
  gim: { bg: "#0B4F9C", node: <svg viewBox="0 0 40 40" className="size-full"><rect width="40" height="40" fill="#0B4F9C" /><circle cx="20" cy="15" r="6" fill="#F7B500" /><text x="20" y="32" fontFamily="Arial" fontWeight="800" fontSize="8" fill="#fff" textAnchor="middle">GIM</text></svg> },
  visa: { bg: "#ffffff", node: <img src={si("visa", "1A1F71")} alt="" className="size-[70%] object-contain" /> },
  mastercard: { bg: "#ffffff", node: <svg viewBox="0 0 40 40" className="size-[80%]"><circle cx="15" cy="20" r="9" fill="#EB001B" /><circle cx="25" cy="20" r="9" fill="#F79E1B" /><path d="M20 12.5a9 9 0 0 1 0 15a9 9 0 0 1 0-15z" fill="#FF5F00" /></svg> },
  paypal: { bg: "#ffffff", node: <img src={si("paypal", "003087")} alt="" className="size-[62%] object-contain" /> },
  applepay: { bg: "#000000", node: <img src={si("applepay", "ffffff")} alt="" className="size-[78%] object-contain" /> },
  gpay: { bg: "#ffffff", node: <img src={si("googlepay", "3C4043")} alt="" className="size-[78%] object-contain" /> },
  usdt: { bg: "#26A17B", node: <img src={si("tether", "ffffff")} alt="" className="size-[60%] object-contain" /> },
  btc: { bg: "#F7931A", node: <img src={si("bitcoin", "ffffff")} alt="" className="size-[62%] object-contain" /> },
};

export function PayLogo({ id, size = 36 }: { id: string; size?: number }) {
  const m = marks[id];
  return (
    // eslint-disable-next-line -- brand colours are intentional, not theme tokens
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg ring-1 ring-border" style={{ width: size, height: size, background: m?.bg }}>
      {m?.node}
    </span>
  );
}
