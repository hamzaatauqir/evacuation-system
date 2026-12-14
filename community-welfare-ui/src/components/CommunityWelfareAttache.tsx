import { T } from "../lib/tokens";
import { Icon } from "./Icon";

/*
 * Visible "who handles community matters" block for the homepage.
 *
 * Search engines only trust structured data that is also shown on the page,
 * so this text is the visible counterpart of the Person / Organization
 * JSON-LD in index.html. Change the officer details in BOTH places.
 */

export const CWA_OFFICER = {
  name: "Mr. Hamza Tauqir",
  title: "First Secretary (Community Welfare Attaché)",
  office: "Community Welfare Wing, Embassy of Pakistan, Kuwait",
};

const CONTACT = {
  email: "parepkuwaitcwa37@gmail.com",
  phone: "+965 2532 2917",
  hours: "Sunday – Thursday, 8:00 AM – 3:30 PM (Kuwait Time)",
};

const RESPONSIBILITIES = [
  "Legal aid, labour disputes and recovery of unpaid salaries",
  "Death cases, compensation and repatriation of bodies",
  "Registration, grading letters and complaints of health workers",
  "Locating or contacting Pakistani nationals in Kuwait",
  "Community complaints, feedback and welfare assistance",
  "KSA transit visa facilitation and Overseas Pakistanis Foundation (OPF) guidance",
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Who handles community welfare matters at the Embassy of Pakistan in Kuwait?",
    a: `Community welfare matters of Pakistanis in Kuwait are handled by the Community Welfare Wing of the Embassy of Pakistan, Kuwait, headed by ${CWA_OFFICER.name}, ${CWA_OFFICER.title}.`,
  },
  {
    q: "Who is the Community Welfare Attaché of Pakistan in Kuwait?",
    a: `${CWA_OFFICER.name} is the ${CWA_OFFICER.title} at the Embassy of Pakistan, Kuwait.`,
  },
  {
    q: "What does the Community Welfare Wing help with?",
    a: `The Community Welfare Wing helps with: ${RESPONSIBILITIES.map((r) => r.charAt(0).toLowerCase() + r.slice(1)).join("; ")}.`,
  },
  {
    q: "How can I contact the Community Welfare Wing in Kuwait?",
    a: `Email ${CONTACT.email} or call ${CONTACT.phone}, ${CONTACT.hours}. Requests can also be submitted and tracked online at cwakuwait.com.`,
  },
  {
    q: "How do I ask the Embassy for legal help with unpaid salary or a death case?",
    a: "Open the Legal Assistance & OPF service on cwakuwait.com and submit your case online. You will receive a reference number to track your request.",
  },
];

const faqJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
}).replace(/</g, "\\u003c");

export function CommunityWelfareAttache() {
  return (
    <section aria-labelledby="cwa-officer-heading" className="cwa-officer">
      <div className="cwa-officer__card">
        <div className="cwa-officer__head">
          <img
            src="/images/gop-emblem.png"
            alt=""
            aria-hidden="true"
            className="cwa-officer__emblem"
            width={56}
            height={64}
            loading="lazy"
          />
          <div>
            <div className="cwa-officer__eyebrow">Who handles community matters</div>
            <h2 id="cwa-officer-heading" className="cwa-officer__name">
              {CWA_OFFICER.name}
            </h2>
            <div className="cwa-officer__title">{CWA_OFFICER.title}</div>
            <div className="cwa-officer__office">{CWA_OFFICER.office}</div>
          </div>
        </div>
        <p className="cwa-officer__lead">
          The Community Welfare Wing looks after the welfare of the Pakistani community in Kuwait. Its work is
          overseen by the Community Welfare Attaché and covers:
        </p>
        <ul className="cwa-officer__list">
          {RESPONSIBILITIES.map((r) => (
            <li key={r}>
              <Icon name="check" size={16} color={T.green} />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="cwa-officer__faq">
        <h2 className="cwa-officer__faq-title">Frequently asked questions</h2>
        {FAQ.map(({ q, a }) => (
          <details key={q} className="cwa-faq">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
    </section>
  );
}
