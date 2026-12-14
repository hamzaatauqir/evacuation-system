import { useNavigate } from "react-router-dom";
import { PublicHeader } from "../components/PublicHeader";
import { HeroCarousel } from "../components/HeroCarousel";
import { ServiceCard } from "../components/ServiceCard";
import { Section, SecTitle } from "../components/Layout";
import { ContactCard } from "../components/ContactCard";
import { CommunityWelfareAttache } from "../components/CommunityWelfareAttache";
import { PageFooter } from "../components/PageFooter";
import { Btn } from "../components/Btn";
import { Icon, type IconName } from "../components/Icon";
import { InternationalNursesDayCampaignCard } from "../components/InternationalNursesDayCampaignCard";
import { HomepageAds } from "../components/HomepageAds";
import { AppointmentBookingCard } from "../components/AppointmentBookingCard";
import { T } from "../lib/tokens";
import { LEGAL_SERVICE_URL, PUBLIC_PORTAL_PATHS, navigateToPublicPortal } from "../lib/publicRoutes";
import { isInternationalNursesDayCampaignActive } from "../lib/seasonalCampaigns";
import { openAppointmentBooking } from "../lib/appointments";

type Variant = "primary" | "navy" | "secondary" | "ghost" | "danger" | "light";

interface Service {
  icon: IconName;
  title: string;
  desc: string;
  cta: string;
  accent: string;
  ctaVariant: Variant;
  onClick: () => void;
}

export function CwaHomePage() {
  const navigate = useNavigate();
  const showInternationalNursesDayCampaign = isInternationalNursesDayCampaignActive();
  const services: Service[] = [
    {
      // Placed first deliberately: downloading a form is the lightest-weight,
      // highest-frequency action on this page, and it is usually the step
      // before one of the case-submitting services below.
      icon: "download",
      title: "Download Embassy Forms",
      desc: "Official downloadable forms for Passport, NADRA, attestation, consular and community welfare services.",
      cta: "Open Service",
      accent: "#B45309",
      ctaVariant: "secondary",
      onClick: () => navigate("/forms"),
    },
    {
      icon: "transit",
      title: "KSA Transit Visa Application",
      desc: "For Pakistani nationals requiring KSA transit or travel facilitation through the Embassy.",
      cta: "Open Service",
      accent: T.navy,
      ctaVariant: "navy",
      onClick: () => navigateToPublicPortal(PUBLIC_PORTAL_PATHS.ksaRegister),
    },
    {
      icon: "user-add",
      title: "Health Workers Registration",
      desc: "For Grading Letters Issuance, resolution of Complaints and Settlement",
      cta: "Open Service",
      accent: T.green,
      ctaVariant: "primary",
      onClick: () => navigate("/nurses"),
    },
    {
      icon: "scale",
      title: "Legal Assistance & OPF Cards",
      desc: "Legal assistance, welfare support, labour complaints, and Overseas Pakistanis Foundation guidance.",
      cta: "Open Service",
      accent: "#2563eb",
      ctaVariant: "secondary",
      onClick: () => window.location.assign(LEGAL_SERVICE_URL),
    },
    {
      icon: "heart",
      title: "Death Cases Process",
      desc: "Death case documentation, repatriation coordination, and family support services.",
      cta: "Open Service",
      accent: "#6b21a8",
      ctaVariant: "secondary",
      onClick: () => navigate("/death-cases"),
    },
    {
      icon: "search",
      title: "Assistance in Locating / Contacting a Pakistani National",
      desc: "Request welfare assistance when a concerned person is unable to establish contact with a Pakistani national believed to be in Kuwait.",
      cta: "Open Service",
      accent: "#0f766e",
      ctaVariant: "secondary",
      onClick: () => navigate("/locating-assistance"),
    },
    {
      icon: "mail",
      title: "Community Feedback / Recommendations / Complaints",
      desc: "Submit community welfare feedback, recommendations, service-related complaints, or suggestions for improvement.",
      cta: "Open Service",
      accent: "#9333ea",
      ctaVariant: "secondary",
      onClick: () => navigate("/community-feedback"),
    },
  ];

  return (
    <div className="fade-in" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <PublicHeader />

      {/* Hero */}
      <section
        style={{
          background: "linear-gradient(160deg,#2D4A6B 0%,#3A6080 100%)",
          padding: "64px 24px 60px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -60,
            right: -60,
            width: 400,
            height: 400,
            borderRadius: "50%",
            background: "radial-gradient(circle,rgba(47,125,78,.12) 0%,transparent 70%)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            position: "relative",
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            gap: 48,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: "1 1 340px", maxWidth: 560 }}>
            <h1
              style={{
                fontSize: "clamp(24px,3.6vw,44px)",
                fontWeight: 800,
                color: "#fff",
                lineHeight: 1.18,
                marginBottom: 14,
                maxWidth: 520,
              }}
            >
              Community Welfare <span style={{ color: "#9cf987" }}>Digital Service</span>
            </h1>
            <p
              style={{
                fontSize: 14,
                color: "rgba(255,255,255,.7)",
                maxWidth: 460,
                lineHeight: 1.78,
                marginBottom: 28,
              }}
            >
              Online facilitation portal for selected Community Welfare services. Select the relevant
              service below to submit, track, or manage your request.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Btn
                variant="primary"
                size="lg"
                onClick={() => navigateToPublicPortal(PUBLIC_PORTAL_PATHS.ksaRegister)}
              >
                Apply for KSA Transit Visa
              </Btn>
              <Btn
                variant="secondary"
                size="lg"
                style={{ background: "#ffffff", color: T.navy, borderColor: "#ffffff" }}
                onClick={() => document.getElementById("cw-services")?.scrollIntoView({ behavior: "smooth" })}
              >
                Browse Services
              </Btn>
              <Btn
                size="lg"
                style={{
                  background: "rgba(255,255,255,.08)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,.2)",
                }}
                onClick={() => navigate("/track-request")}
              >
                <Icon name="search" size={17} color="white" /> Track Application
              </Btn>
              <Btn
                size="lg"
                style={{
                  background: "rgba(255,255,255,.08)",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,.2)",
                }}
                onClick={openAppointmentBooking}
              >
                <Icon name="clock" size={17} color="white" /> Book an Appointment
              </Btn>
            </div>
            <p
              style={{
                fontSize: 12,
                color: "rgba(255,255,255,.68)",
                marginTop: 12,
                maxWidth: 560,
                lineHeight: 1.6,
              }}
            >
              Track feedback, complaints, legal/OPF support, locating assistance, death case requests, and health worker requests using your reference number.
            </p>
          </div>
          <div style={{ flex: "1 1 300px", maxWidth: 440 }}>
            <HeroCarousel inline caption="Serving the Pakistani Community in Kuwait" />
          </div>
        </div>
      </section>

      <main style={{ flex: 1 }}>
        <Section bg={T.bg} style={{ paddingTop: 64, paddingBottom: 64 }} id="cw-services">
          {/* Banner renders here (below the hero, before the services grid),
              matching the Flask homepage slot; the popup portals to <body>. */}
          <HomepageAds />
          <AppointmentBookingCard />
          {showInternationalNursesDayCampaign ? (
            <div style={{ marginBottom: 28 }}>
              <InternationalNursesDayCampaignCard variant="homepage" portalHref="/nurses/login" />
            </div>
          ) : null}
          <SecTitle
            title="Community Welfare Services"
            sub="Select the relevant service to access forms, submit requests, or track existing applications."
            center
          />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(255px,1fr))",
              gap: 20,
            }}
          >
            {services.map((s) => (
              <ServiceCard
                key={s.title}
                icon={s.icon}
                title={s.title}
                desc={s.desc}
                cta={s.cta}
                accent={s.accent}
                ctaVariant={s.ctaVariant}
                onClick={s.onClick}
              />
            ))}
          </div>
        </Section>

        <Section bg={T.surfaceLow} style={{ paddingTop: 56 }}>
          <CommunityWelfareAttache />
          <ContactCard
            email="parepkuwaitcwa37@gmail.com"
            phone="+965 2532 2917"
            hours="Sunday – Thursday, 8:00 AM – 3:30 PM (Kuwait Time)"
          />
        </Section>
      </main>

      <PageFooter />
    </div>
  );
}
