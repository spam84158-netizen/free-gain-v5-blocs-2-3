import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
export function SectionHead({ eyebrow, title, to, right }: { eyebrow?: string; title: string; to?: "/sports" | "/casino" | "/promos"; right?: ReactNode }) {
  return (
    <div className="fg-section-head">
      <div>
        {eyebrow && <div className="eyebrow mb-0.5">{eyebrow}</div>}
        <h2 className="font-display">{title}</h2>
      </div>
      {right}
      {to && (
        <Link to={to} aria-label={`Voir ${title}`} className="press flex size-8 items-center justify-center rounded-md bg-secondary"><ChevronRight className="size-4" /></Link>
      )}
    </div>
  );
}
