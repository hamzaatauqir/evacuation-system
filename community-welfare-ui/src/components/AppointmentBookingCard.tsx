import { T } from "../lib/tokens";
import { Icon } from "./Icon";
import { NoticeCard } from "./NoticeCard";
import {
  APPOINTMENT_ARRIVAL_NOTE,
  APPOINTMENT_WAITING_NOTE,
  EMBASSY_APPOINTMENT_LANGUAGES,
  EMBASSY_APPOINTMENT_SERVICES,
  EMBASSY_APPOINTMENT_URL,
} from "../lib/appointments";
import { useHomeLang, useT } from "../lib/homeLang";

/**
 * Homepage panel for the external Embassy appointment booking system.
 *
 * The CTA is a real anchor (not a <Btn>) because it leaves this app entirely —
 * that keeps middle-click / "open in new tab" / copy-link working.
 *
 * Copy comes from lib/homeLang.tsx (English/Urdu). On phones the four service
 * boxes collapse to a 2×2 grid of titles (see .cwa-appt CSS) so the card no
 * longer fills several screens.
 */
export function AppointmentBookingCard() {
  const { lang } = useHomeLang();
  const t = useT().appt;
  // English copy comes straight from lib/appointments.ts; Urdu from homeLang.
  const ur = lang === "ur";
  const heading = ur ? t.title : "Online Appointment for Embassy Services";
  const services = ur ? t.services : EMBASSY_APPOINTMENT_SERVICES;
  const arrive = ur ? t.arrive : APPOINTMENT_ARRIVAL_NOTE;
  const wait = ur ? t.wait : APPOINTMENT_WAITING_NOTE;
  return (
    <div id="embassy-appointments" className="cwa-appt">
      <div className="cwa-appt__band">
        <div className="cwa-appt__band-icon">
          <Icon name="clock" size={22} color="#9cf987" />
        </div>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <h2 className="cwa-appt__title">{heading}</h2>
          <p className="cwa-appt__purpose">{t.purpose}</p>
        </div>
      </div>

      <div className="cwa-appt__body">
        <div className="cwa-appt__label">{t.bookFor}</div>

        <ul className="cwa-appt__services">
          {services.map((s) => (
            <li key={s.title} className="cwa-appt__svc">
              <Icon name="check" size={15} color={T.green} />
              <div>
                <div className="cwa-appt__svc-title">{s.title}</div>
                <div className="cwa-appt__svc-desc">{s.desc}</div>
              </div>
            </li>
          ))}
        </ul>

        <div style={{ display: "grid", gap: 10, marginBottom: 22 }}>
          <NoticeCard type="warning" title={t.arriveTitle}>
            {arrive}
          </NoticeCard>
          <NoticeCard type="info" title={t.waitTitle}>
            {wait}
          </NoticeCard>
        </div>

        <div className="cwa-appt__cta-row">
          <a
            href={EMBASSY_APPOINTMENT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cwa-btn cwa-btn--primary cwa-btn--lg"
          >
            <Icon name="clock" size={18} color="currentColor" />
            {t.cta}
          </a>
          <div className="cwa-appt__note">
            {t.note} {EMBASSY_APPOINTMENT_LANGUAGES.join(", ")}
          </div>
        </div>
      </div>
    </div>
  );
}
