import { useEffect } from "react";
import { LEGAL_SERVICE_URL } from "../lib/publicRoutes";

// /legal-opf used to be the in-portal Legal & OPF page. Legal assistance now
// lives on the dedicated legal service, so old links and bookmarks are sent there.
export function LegalServiceRedirect() {
  useEffect(() => {
    window.location.replace(LEGAL_SERVICE_URL);
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#F7FAFC",
      }}
    >
      <div
        style={{
          maxWidth: 520,
          width: "100%",
          background: "#fff",
          border: "1px solid #D8E0E7",
          borderRadius: 16,
          padding: "28px 24px",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(0,33,71,.10)",
        }}
      >
        <h1 style={{ marginBottom: 10, fontSize: 24, color: "#1E3A52" }}>Redirecting to Legal Assistance</h1>
        <p style={{ marginBottom: 16, color: "#5B6773", lineHeight: 1.7 }}>
          If the legal assistance page does not open automatically, continue with the link below.
        </p>
        <a
          href={LEGAL_SERVICE_URL}
          style={{
            display: "inline-block",
            padding: "12px 18px",
            borderRadius: 10,
            background: "#2F7D4E",
            color: "#fff",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Open Legal Assistance
        </a>
      </div>
    </main>
  );
}
