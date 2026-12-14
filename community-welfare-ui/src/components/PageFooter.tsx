import { useState } from "react";
import { Link } from "react-router-dom";
import { T } from "../lib/tokens";
import { BACKEND_PORTAL } from "../lib/api";
import { LEGAL_SERVICE_URL } from "../lib/publicRoutes";
import { useT } from "../lib/homeLang";

export function PageFooter() {
  const [logoError, setLogoError] = useState(false);
  const t = useT();
  const links: [string, string][] = [
    ["/", t.nav.home],
    ["/forms", t.nav.forms],
    ["/nurses", t.nav.nurses],
    [LEGAL_SERVICE_URL, t.nav.legal],
    ["/death-cases", t.nav.death],
    ["/track-request", t.nav.track],
  ];
  const linkStyle = { fontSize: 13, color: T.muted, textDecoration: "none" };

  return (
    <footer style={{ background: T.surface, borderTop: `1px solid ${T.borderLt}`, marginTop: "auto" }}>
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: "28px 24px",
          display: "flex",
          flexWrap: "wrap",
          gap: 20,
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {!logoError ? (
            <img
              src="/images/pakistan-emblem.png"
              alt="Government of Pakistan emblem"
              className="cwa-public-footer__logo"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: `1px solid ${T.borderLt}`,
                background: T.surfaceLow,
                flexShrink: 0,
              }}
              aria-hidden="true"
            />
          )}
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: T.navy, marginBottom: 3 }}>{t.footer.embassy}</div>
            <div style={{ fontSize: 12, color: T.muted }}>{t.footer.portal}</div>
          </div>
        </div>
        <nav style={{ display: "flex", gap: "8px 20px", flexWrap: "wrap" }} aria-label="Footer">
          {links.map(([to, label]) =>
            to.startsWith("http") ? (
              <a key={to} href={to} style={linkStyle}>
                {label}
              </a>
            ) : (
              <Link key={to} to={to} style={linkStyle}>
                {label}
              </Link>
            ),
          )}
        </nav>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          {/* Staff sign-in lives here, not in the public header: it is for
              Embassy staff only and was competing with the public services. */}
          <a href={`${BACKEND_PORTAL}/login`} style={{ ...linkStyle, fontSize: 12, fontWeight: 600, color: T.navy }}>
            {t.footer.staff}
          </a>
          <div style={{ fontSize: 11, color: "#7A8A96" }}>
            © {new Date().getFullYear()} {t.footer.rights}
          </div>
        </div>
      </div>
    </footer>
  );
}
