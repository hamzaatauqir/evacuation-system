import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "./Icon";

interface HomeServiceTileProps {
  icon: IconName;
  title: string;
  desc: string;
  cta: string;
  accent: string;
  /** In-app route ("/forms") or a full URL that leaves this app. */
  href: string;
  /** Solid CTA for the most-used services; the rest are outlined. */
  emphasis?: boolean;
  rtl?: boolean;
}

/**
 * Homepage service tile. The whole tile is one link (a real <a>, so
 * middle-click, long-press and "copy link" work). On desktop it is a card with
 * a CTA label; on phones it collapses to a compact row (see .cwa-svc CSS).
 * The nurses page keeps the older button-style ServiceCard.
 */
export function HomeServiceTile({ icon, title, desc, cta, accent, href, emphasis, rtl }: HomeServiceTileProps) {
  const chevron: IconName = rtl ? "chevron-l" : "chevron-r";
  const body = (
    <>
      <span className="cwa-svc__icon" style={{ background: `${accent}18` }}>
        <Icon name={icon} size={22} color={accent} />
      </span>
      <span className="cwa-svc__text">
        <span className="cwa-svc__title">{title}</span>
        <span className="cwa-svc__desc">{desc}</span>
      </span>
      <span
        className={`cwa-svc__cta${emphasis ? " cwa-svc__cta--solid" : ""}`}
        style={emphasis ? { background: accent, borderColor: accent } : { color: accent, borderColor: accent }}
      >
        {cta}
        <Icon name={chevron} size={15} color="currentColor" />
      </span>
      <span className="cwa-svc__chev" aria-hidden="true">
        <Icon name={chevron} size={18} color="#7A8A96" />
      </span>
    </>
  );
  const style = { borderTopColor: accent, "--accent": accent } as CSSProperties;
  return /^https?:\/\//.test(href) ? (
    <a href={href} className="cwa-svc card-hover" style={style}>
      {body}
    </a>
  ) : (
    <Link to={href} className="cwa-svc card-hover" style={style}>
      {body}
    </Link>
  );
}
