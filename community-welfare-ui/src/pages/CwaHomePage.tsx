import { Link } from "react-router-dom";
import { PublicHeader } from "../components/PublicHeader";
import { HomeServiceTile } from "../components/HomeServiceTile";
import { Section, SecTitle } from "../components/Layout";
import { ContactCard } from "../components/ContactCard";
import { CommunityWelfareAttache } from "../components/CommunityWelfareAttache";
import { PageFooter } from "../components/PageFooter";
import { Icon, type IconName } from "../components/Icon";
import { InternationalNursesDayCampaignCard } from "../components/InternationalNursesDayCampaignCard";
import { HomepageAds } from "../components/HomepageAds";
import { AppointmentBookingCard } from "../components/AppointmentBookingCard";
import { T } from "../lib/tokens";
import { LEGAL_SERVICE_URL, PUBLIC_PORTAL_PATHS, publicPortalUrl } from "../lib/publicRoutes";
import { isInternationalNursesDayCampaignActive } from "../lib/seasonalCampaigns";
import { EMBASSY_APPOINTMENT_URL } from "../lib/appointments";
import {
  CWA_EMAIL,
  CWA_PHONE,
  EMBASSY_MAPS_URL,
  HomeLangProvider,
  type ServiceKey,
  useHomeLang,
  useT,
} from "../lib/homeLang";

const KSA_URL = publicPortalUrl(PUBLIC_PORTAL_PATHS.ksaRegister);

interface ServiceDef {
  key: ServiceKey;
  icon: IconName;
  accent: string;
  href: string;
  emphasis?: boolean;
}

// Order: forms first (lightest, most frequent, usually the step before a
// case-submitting service), then the services people come for most.
const SERVICES: ServiceDef[] = [
  { key: "forms", icon: "download", accent: "#B45309", href: "/forms" },
  { key: "ksa", icon: "transit", accent: T.navy, href: KSA_URL, emphasis: true },
  { key: "nurses", icon: "user-add", accent: T.green, href: "/nurses", emphasis: true },
  { key: "legal", icon: "scale", accent: "#2563eb", href: LEGAL_SERVICE_URL },
  { key: "death", icon: "heart", accent: "#6b21a8", href: "/death-cases" },
  { key: "locate", icon: "search", accent: "#0f766e", href: "/locating-assistance" },
  { key: "feedback", icon: "mail", accent: "#9333ea", href: "/community-feedback" },
];

const QUICK_HELP: { key: keyof ReturnType<typeof useT>["hero"]["help"]; icon: IconName; href: string }[] = [
  { key: "legal", icon: "scale", href: LEGAL_SERVICE_URL },
  { key: "death", icon: "heart", href: "/death-cases" },
  { key: "ksa", icon: "transit", href: KSA_URL },
  { key: "forms", icon: "download", href: "/forms" },
  { key: "nurses", icon: "user-add", href: "/nurses" },
  { key: "locate", icon: "search", href: "/locating-assistance" },
];

function SmartLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return /^https?:\/\//.test(href) ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

function HomeContent() {
  const { lang } = useHomeLang();
  const t = useT();
  const rtl = lang === "ur";
  const chevron: IconName = rtl ? "chevron-l" : "chevron-r";
  const showInternationalNursesDayCampaign = isInternationalNursesDayCampaignActive();

  return (
    <div className="fade-in" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <PublicHeader />

      {/* Hero */}
      <section className="cwa-hero">
        <div className="cwa-hero__inner">
          <div className="cwa-hero__copy">
            <div className="cwa-hero__eyebrow">
              <img src="/images/gop-emblem.png" alt="" aria-hidden="true" />
              {t.hero.eyebrow}
            </div>
            <h1 className="cwa-hero__title">
              {t.hero.title1} <span>{t.hero.title2}</span>
            </h1>
            <p className="cwa-hero__sub">{t.hero.sub}</p>
            <div className="cwa-hero__actions">
              <a
                href={EMBASSY_APPOINTMENT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="cwa-btn cwa-btn--primary cwa-btn--lg"
              >
                <Icon name="clock" size={18} color="currentColor" /> {t.hero.book}
              </a>
              <Link to="/track-request" className="cwa-btn cwa-btn--white cwa-btn--lg">
                <Icon name="search" size={18} color="currentColor" /> {t.hero.track}
              </Link>
            </div>
          </div>

          <nav className="cwa-quick" aria-labelledby="cwa-quick-title">
            <h2 id="cwa-quick-title" className="cwa-quick__title">
              {t.hero.helpTitle}
            </h2>
            <ul className="cwa-quick__list">
              {QUICK_HELP.map((q) => (
                <li key={q.key}>
                  <SmartLink href={q.href} className="cwa-quick__item">
                    <span className="cwa-quick__icon">
                      <Icon name={q.icon} size={18} color={T.green} />
                    </span>
                    <span className="cwa-quick__label">{t.hero.help[q.key]}</span>
                    <Icon name={chevron} size={16} color="#7A8A96" />
                  </SmartLink>
                </li>
              ))}
            </ul>
            <a href="#cw-services" className="cwa-quick__all">
              {t.hero.allServices}
              <Icon name="chevron-d" size={15} color="currentColor" />
            </a>
          </nav>
        </div>
      </section>

      <main style={{ flex: 1 }}>
        <Section bg={T.bg} style={{ paddingTop: 56, paddingBottom: 64 }}>
          {/* Banner renders here (below the hero, before the services grid),
              matching the Flask homepage slot; the popup portals to <body>.
              Advertisements are owner-managed: do not restyle or move them. */}
          <div className="cwa-ads-slot" dir="ltr" lang="en">
            <HomepageAds />
          </div>
          <AppointmentBookingCard />
          {showInternationalNursesDayCampaign ? (
            <div style={{ marginBottom: 28 }}>
              <InternationalNursesDayCampaignCard variant="homepage" portalHref="/nurses/login" />
            </div>
          ) : null}
          <div id="cw-services" style={{ scrollMarginTop: 90 }}>
            <SecTitle title={t.services.title} sub={t.services.sub} center />
            <div className="cwa-svc-grid">
              {SERVICES.map((s) => {
                const copy = t.services.items[s.key];
                return (
                  <HomeServiceTile
                    key={s.key}
                    icon={s.icon}
                    title={copy.title}
                    desc={copy.desc}
                    cta={copy.cta}
                    accent={s.accent}
                    href={s.href}
                    emphasis={s.emphasis}
                    rtl={rtl}
                  />
                );
              })}
            </div>
          </div>
        </Section>

        <Section bg={T.surfaceLow} style={{ paddingTop: 56 }}>
          <CommunityWelfareAttache />
          <ContactCard
            email={CWA_EMAIL}
            phone={CWA_PHONE}
            hours={t.contact.hours}
            title={t.contact.title}
            subtitle={t.contact.sub}
            address={t.contact.address}
            mapUrl={EMBASSY_MAPS_URL}
            mapLabel={t.contact.map}
          />
        </Section>
      </main>

      <PageFooter />
    </div>
  );
}

export function CwaHomePage() {
  return (
    <HomeLangProvider>
      <HomeContent />
    </HomeLangProvider>
  );
}
