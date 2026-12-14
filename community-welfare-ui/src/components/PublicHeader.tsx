import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { T } from "../lib/tokens";
import { hasNursePortal } from "../lib/nursePortal";
import { LEGAL_SERVICE_URL, PUBLIC_PORTAL_PATHS, publicPortalUrl } from "../lib/publicRoutes";
import { useHomeLang, useT } from "../lib/homeLang";
import { Icon } from "./Icon";

interface NavLink {
  to?: string;
  href?: string;
  external?: boolean;
  label: string;
  accent?: boolean;
}

const NURSES_LINKS: NavLink[] = [
  { to: "/nurses", label: "Nurses Home" },
  { to: "/nurses/register", label: "Registration" },
  { to: "/nurses/login", label: "Login / Track" },
];

export function PublicHeader() {
  const [mob, setMob] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const location = useLocation();
  const { lang, setLang } = useHomeLang();
  const t = useT();
  const MAIN_LINKS: NavLink[] = [
    { href: publicPortalUrl(PUBLIC_PORTAL_PATHS.ksaRegister), external: true, label: t.nav.ksa, accent: true },
    { to: "/", label: t.nav.home },
    { to: "/forms", label: t.nav.forms },
    { to: "/nurses", label: t.nav.nurses },
    { href: LEGAL_SERVICE_URL, external: true, label: t.nav.legal },
    { to: "/death-cases", label: t.nav.death },
    { to: "/track-request", label: t.nav.track },
  ];
  const isNurses = location.pathname.startsWith("/nurses");
  const nurseLinks = hasNursePortal()
    ? [...NURSES_LINKS, { to: "/nurses/portal", label: "Nurse Portal" }]
    : NURSES_LINKS;
  const links = isNurses ? nurseLinks : MAIN_LINKS;

  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" : location.pathname === to || location.pathname.startsWith(to + "/");

  return (
    <header className="cwa-public-header">
      <div className="cwa-public-header__inner">
        <Link to="/" className="cwa-public-header__brand">
          {logoError ? (
            <div className="cwa-public-header__logo-fallback" aria-hidden="true" />
          ) : (
            <img
              src="/images/pakistan-emblem.png"
              alt="Government of Pakistan emblem"
              className="cwa-public-header__logo"
              onError={() => setLogoError(true)}
            />
          )}
          <div className="cwa-public-header__titles">
            <div className="cwa-public-header__gov">{t.header.gov}</div>
            <div className="cwa-public-header__embassy">{t.header.embassy}</div>
            <div className="cwa-public-header__wing">{t.header.wing}</div>
          </div>
        </Link>

        <nav className="cwa-public-header__nav hide-mobile">
          {links.map((l) => (
            l.external ? (
              <a
                key={l.label}
                href={l.href}
                className={`cwa-public-header__nav-link${l.accent ? " cwa-public-header__nav-link--accent" : ""}`}
                data-service={l.accent ? "ksa-transit" : undefined}
              >
                {l.label}
              </a>
            ) : (
              <Link
                key={l.to}
                to={l.to || "/"}
                className={`cwa-public-header__nav-link${isActive(l.to || "/") ? " is-active" : ""}`}
              >
                {l.label}
              </Link>
            )
          ))}
        </nav>

        <div className="cwa-public-header__actions">
          {setLang ? (
            <button
              type="button"
              className="cwa-lang-switch"
              onClick={() => setLang(lang === "ur" ? "en" : "ur")}
              aria-label={t.switchLabel}
              title={t.switchLabel}
              lang={lang === "ur" ? "en" : "ur"}
            >
              {t.switchTo}
            </button>
          ) : null}
          <button
            type="button"
            className="cwa-public-header__menu-btn show-mobile"
            onClick={() => setMob(!mob)}
            aria-label={t.header.menu}
            aria-expanded={mob}
          >
            <Icon name="menu" size={20} color={T.navy} />
          </button>
        </div>
      </div>

      {mob ? (
        <div className="cwa-public-header__drawer">
          {links.map((l) => (
            l.external ? (
              <a
                key={l.label}
                href={l.href}
                className={`cwa-public-header__drawer-link${l.accent ? " cwa-public-header__drawer-link--accent" : ""}`}
                data-service={l.accent ? "ksa-transit" : undefined}
                onClick={() => setMob(false)}
              >
                {l.label}
              </a>
            ) : (
              <Link
                key={l.to}
                to={l.to || "/"}
                className={`cwa-public-header__drawer-link${isActive(l.to || "/") ? " is-active" : ""}`}
                onClick={() => setMob(false)}
              >
                {l.label}
              </Link>
            )
          ))}
        </div>
      ) : null}
    </header>
  );
}
