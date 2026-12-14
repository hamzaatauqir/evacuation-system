import type { CSSProperties } from "react";
import { Icon } from "./Icon";

interface ContactCardProps {
  email?: string;
  phone?: string;
  hours?: string;
  title?: string;
  subtitle?: string;
  /** Postal address line; shown with a map link when mapUrl is given. */
  address?: string;
  mapUrl?: string;
  mapLabel?: string;
}

const pill: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 9,
  fontSize: 14,
  fontWeight: 600,
  color: "#fff",
  padding: "11px 18px",
  borderRadius: 8,
  background: "rgba(255,255,255,.1)",
  border: "1px solid rgba(255,255,255,.18)",
  textDecoration: "none",
};

export function ContactCard({
  email,
  phone,
  hours,
  title = "Need Immediate Assistance?",
  subtitle = "If you face difficulties or require urgent consular welfare support, please reach out directly.",
  address,
  mapUrl,
  mapLabel = "Open in Google Maps",
}: ContactCardProps) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg,#2D4A6B 0%,#3A6080 100%)",
        borderRadius: 16,
        padding: "40px 24px",
        color: "#fff",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>{title}</div>
      <div
        style={{
          fontSize: 14,
          color: "rgba(255,255,255,.8)",
          maxWidth: 480,
          margin: "0 auto 28px",
          lineHeight: 1.6,
        }}
      >
        {subtitle}
      </div>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        {phone && (
          <a href={`tel:${phone.replace(/\s/g, "")}`} style={pill}>
            <Icon name="phone" size={16} color="#9cf987" />
            <span dir="ltr">{phone}</span>
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} style={pill}>
            <Icon name="mail" size={16} color="#9cf987" />
            <span dir="ltr">{email}</span>
          </a>
        )}
        {address && mapUrl && (
          <a href={mapUrl} target="_blank" rel="noopener noreferrer" style={pill}>
            <Icon name="building" size={16} color="#9cf987" />
            {mapLabel}
          </a>
        )}
      </div>
      {address && (
        <div style={{ fontSize: 13, color: "rgba(255,255,255,.85)", marginTop: 18, lineHeight: 1.6 }}>
          {address}
        </div>
      )}
      {hours && (
        <div style={{ fontSize: 13, color: "rgba(255,255,255,.75)", marginTop: address ? 4 : 18 }}>{hours}</div>
      )}
    </div>
  );
}
