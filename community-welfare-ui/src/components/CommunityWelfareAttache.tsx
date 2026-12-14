import { T } from "../lib/tokens";
import { homeFaq, useHomeLang, useT } from "../lib/homeLang";
import { Icon } from "./Icon";

/*
 * Visible "who handles community matters" block for the homepage.
 *
 * Search engines only trust structured data that is also shown on the page,
 * so this text is the visible counterpart of the Person / Organization
 * JSON-LD in index.html. Officer details live in lib/homeLang.tsx (English and
 * Urdu); change them there AND in index.html.
 */

// Always English: this is what search engines read, whatever language the
// visitor picked.
const faqJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: homeFaq("en").map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
}).replace(/</g, "\\u003c");

export function CommunityWelfareAttache() {
  const { lang } = useHomeLang();
  const t = useT().officer;
  const faq = homeFaq(lang);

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
            <div className="cwa-officer__eyebrow">{t.eyebrow}</div>
            <h2 id="cwa-officer-heading" className="cwa-officer__name">
              {t.name}
            </h2>
            <div className="cwa-officer__title">{t.title}</div>
            <div className="cwa-officer__office">{t.office}</div>
          </div>
        </div>
        <p className="cwa-officer__lead">{t.lead}</p>
        <ul className="cwa-officer__list">
          {t.responsibilities.map((r) => (
            <li key={r}>
              <Icon name="check" size={16} color={T.green} />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="cwa-officer__faq">
        <h2 className="cwa-officer__faq-title">{t.faqTitle}</h2>
        {faq.map(({ q, a }) => (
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
