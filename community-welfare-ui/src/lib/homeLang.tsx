import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  APPOINTMENT_ARRIVAL_NOTE,
  APPOINTMENT_PURPOSE_NOTE,
  APPOINTMENT_WAITING_NOTE,
  EMBASSY_APPOINTMENT_SERVICES,
} from "./appointments";

/*
 * English / Urdu switch for the public homepage.
 *
 * Scope is deliberately the homepage only (its header, body and footer): the
 * other public pages are forms whose wording is checked against case-handling
 * rules and stay English. Outside <HomeLangProvider> every consumer gets
 * "en" and no switch is shown, so the shared header/footer are unchanged there.
 *
 * Direction is applied to the provider's own wrapper (not <html>), so leaving
 * the homepage can never leave another page laid out right-to-left.
 */

export type Lang = "en" | "ur";

const STORAGE_KEY = "cwa_home_lang";

interface LangCtx {
  lang: Lang;
  setLang?: (lang: Lang) => void;
}

const Ctx = createContext<LangCtx>({ lang: "en" });

function readStored(): Lang {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "ur" ? "ur" : "en";
  } catch {
    return "en";
  }
}

export function HomeLangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStored);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the choice simply is not remembered */
    }
  }, []);

  useEffect(() => {
    document.title =
      lang === "ur"
        ? "کمیونٹی ویلفیئر ونگ — سفارتخانہ پاکستان، کویت"
        : "Community Welfare Wing (CWA) — Embassy of Pakistan, Kuwait";
  }, [lang]);

  return (
    <Ctx.Provider value={{ lang, setLang }}>
      <div lang={lang} dir={lang === "ur" ? "rtl" : "ltr"} className="cwa-home-lang">
        {children}
      </div>
    </Ctx.Provider>
  );
}

export function useHomeLang(): LangCtx {
  return useContext(Ctx);
}

/** Picks the string for the current language. */
export function useT() {
  const { lang } = useHomeLang();
  return HOME_TEXT[lang];
}

/* ── Copy ─────────────────────────────────────────────────────────────── */

const OFFICER_EN = "Mr. Hamza Tauqir";
const OFFICER_UR = "جناب حمزہ توقیر";
const OFFICER_TITLE_EN = "First Secretary (Community Welfare Attaché)";
const OFFICER_TITLE_UR = "فرسٹ سیکرٹری (کمیونٹی ویلفیئر اتاشی)";
export const CWA_EMAIL = "parepkuwaitcwa37@gmail.com";
export const CWA_PHONE = "+965 2532 2917";
export const EMBASSY_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Embassy+of+Pakistan+Jabriya+Kuwait";

const RESP_EN = [
  "Legal aid, labour disputes and recovery of unpaid salaries",
  "Death cases, compensation and repatriation of bodies",
  "Registration, grading letters and complaints of health workers",
  "Locating or contacting Pakistani nationals in Kuwait",
  "Community complaints, feedback and welfare assistance",
  "KSA transit visa facilitation and Overseas Pakistanis Foundation (OPF) guidance",
];
const RESP_UR = [
  "قانونی مدد، لیبر تنازعات اور واجب الادا تنخواہوں کی وصولی",
  "اموات کے کیسز، معاوضہ اور میت کی وطن واپسی",
  "ہیلتھ ورکرز کی رجسٹریشن، گریڈنگ لیٹرز اور شکایات",
  "کویت میں پاکستانی شہریوں کی تلاش یا اُن سے رابطہ",
  "کمیونٹی شکایات، آراء اور فلاحی امداد",
  "سعودی عرب ٹرانزٹ ویزا میں سہولت اور اوورسیز پاکستانیز فاؤنڈیشن (OPF) سے متعلق رہنمائی",
];

export type ServiceKey = "forms" | "ksa" | "nurses" | "legal" | "death" | "locate" | "feedback";

const en = {
  switchTo: "اردو",
  switchLabel: "اردو میں دیکھیں (View in Urdu)",
  header: {
    gov: "Government of Pakistan",
    embassy: "Embassy of Pakistan, Kuwait",
    wing: "Community Welfare Wing",
    menu: "Open menu",
  },
  nav: {
    ksa: "KSA Transit",
    home: "Home",
    forms: "Forms",
    nurses: "Nurses",
    legal: "Legal & OPF",
    death: "Death Cases",
    track: "Track Request",
  },
  hero: {
    eyebrow: "Embassy of Pakistan, Kuwait",
    title1: "Community Welfare",
    title2: "Digital Service",
    sub: "Online services of the Community Welfare Wing for Pakistanis in Kuwait. Submit a request, book an appointment, or track your application.",
    book: "Book an Appointment",
    track: "Track Application",
    helpTitle: "What do you need help with?",
    help: {
      legal: "Unpaid salary or labour dispute",
      death: "Report a death case",
      ksa: "KSA transit visa",
      forms: "Download embassy forms",
      nurses: "Nurses & health workers",
      locate: "Find a Pakistani in Kuwait",
    },
    allServices: "See all services",
  },
  services: {
    title: "Community Welfare Services",
    sub: "Choose a service to submit a request, download forms, or track an existing application.",
    items: {
      forms: {
        title: "Download Embassy Forms",
        desc: "Official forms for Passport, NADRA, attestation, consular and community welfare services.",
        cta: "Download forms",
      },
      ksa: {
        title: "KSA Transit Visa Application",
        desc: "For Pakistani nationals requiring KSA transit or travel facilitation through the Embassy.",
        cta: "Apply now",
      },
      nurses: {
        title: "Health Workers Registration",
        desc: "For grading letters, resolution of complaints and settlement.",
        cta: "Register or log in",
      },
      legal: {
        title: "Legal Assistance & OPF Cards",
        desc: "Legal assistance, welfare support, labour complaints, and Overseas Pakistanis Foundation guidance.",
        cta: "Get legal help",
      },
      death: {
        title: "Death Cases Process",
        desc: "Death case documentation, repatriation coordination, and family support services.",
        cta: "Report a case",
      },
      locate: {
        title: "Locating / Contacting a Pakistani National",
        desc: "Request welfare assistance when you cannot contact a Pakistani national believed to be in Kuwait.",
        cta: "Request assistance",
      },
      feedback: {
        title: "Community Feedback & Complaints",
        desc: "Submit feedback, recommendations, service-related complaints, or suggestions for improvement.",
        cta: "Send feedback",
      },
    } as Record<ServiceKey, { title: string; desc: string; cta: string }>,
  },
  appt: {
    title: "Online Appointment for Embassy Services",
    purpose: APPOINTMENT_PURPOSE_NOTE,
    bookFor: "Appointments can be booked for:",
    // English copy is owned by lib/appointments.ts (single source of truth).
    services: EMBASSY_APPOINTMENT_SERVICES,
    arriveTitle: "Reach the Embassy at your appointment time",
    arrive: APPOINTMENT_ARRIVAL_NOTE,
    waitTitle: "Expected waiting time",
    wait: APPOINTMENT_WAITING_NOTE,
    cta: "Book an Appointment",
    note: "Opens the Embassy appointment system in a new tab · Available in",
  },
  officer: {
    eyebrow: "Who handles community matters",
    name: OFFICER_EN,
    title: OFFICER_TITLE_EN,
    office: "Community Welfare Wing, Embassy of Pakistan, Kuwait",
    lead: "The Community Welfare Wing looks after the welfare of the Pakistani community in Kuwait. Its work is overseen by the Community Welfare Attaché and covers:",
    responsibilities: RESP_EN,
    faqTitle: "Frequently asked questions",
  },
  contact: {
    title: "Need Immediate Assistance?",
    sub: "If you face difficulties or require urgent consular welfare support, please reach out directly.",
    hours: "Sunday – Thursday, 8:00 AM – 3:30 PM (Kuwait Time)",
    address: "Embassy of Pakistan, Villa 440, Street 108, Block 12, Jabriya, Kuwait",
    map: "Open in Google Maps",
  },
  footer: {
    embassy: "Embassy of Pakistan, Kuwait",
    portal: "Community Welfare Wing — Digital Services Portal",
    rights: "Embassy of Pakistan Kuwait. All Rights Reserved.",
    staff: "Staff login",
  },
};

export type HomeText = typeof en;

const ur: HomeText = {
  switchTo: "English",
  switchLabel: "View in English (انگریزی میں دیکھیں)",
  header: {
    gov: "حکومتِ پاکستان",
    embassy: "سفارتخانہ پاکستان، کویت",
    wing: "کمیونٹی ویلفیئر ونگ",
    menu: "مینو کھولیں",
  },
  nav: {
    ksa: "سعودی ٹرانزٹ",
    home: "ہوم",
    forms: "فارمز",
    nurses: "نرسز",
    legal: "قانونی مدد و OPF",
    death: "اموات کے کیسز",
    track: "درخواست کی صورتحال",
  },
  hero: {
    eyebrow: "سفارتخانہ پاکستان، کویت",
    title1: "کمیونٹی ویلفیئر",
    title2: "ڈیجیٹل سروس",
    sub: "کویت میں مقیم پاکستانیوں کے لیے کمیونٹی ویلفیئر ونگ کی آن لائن خدمات۔ درخواست جمع کرائیں، اپائنٹمنٹ بک کریں یا اپنی درخواست کی صورتحال معلوم کریں۔",
    book: "اپائنٹمنٹ بک کریں",
    track: "درخواست کی صورتحال",
    helpTitle: "آپ کو کس سلسلے میں مدد درکار ہے؟",
    help: {
      legal: "تنخواہ کی عدم ادائیگی یا لیبر تنازعہ",
      death: "وفات کے کیس کی اطلاع دیں",
      ksa: "سعودی عرب ٹرانزٹ ویزا",
      forms: "سفارتخانے کے فارمز ڈاؤن لوڈ کریں",
      nurses: "نرسز اور ہیلتھ ورکرز",
      locate: "کویت میں کسی پاکستانی کو تلاش کریں",
    },
    allServices: "تمام خدمات دیکھیں",
  },
  services: {
    title: "کمیونٹی ویلفیئر خدمات",
    sub: "درخواست جمع کرانے، فارمز ڈاؤن لوڈ کرنے یا موجودہ درخواست کی صورتحال جاننے کے لیے سروس منتخب کریں۔",
    items: {
      forms: {
        title: "سفارتخانے کے فارمز",
        desc: "پاسپورٹ، نادرا، تصدیق، قونصلر اور کمیونٹی ویلفیئر خدمات کے سرکاری فارمز۔",
        cta: "فارمز ڈاؤن لوڈ کریں",
      },
      ksa: {
        title: "سعودی عرب ٹرانزٹ ویزا درخواست",
        desc: "سفارتخانے کے ذریعے سعودی عرب ٹرانزٹ یا سفری سہولت کے خواہشمند پاکستانی شہریوں کے لیے۔",
        cta: "درخواست دیں",
      },
      nurses: {
        title: "ہیلتھ ورکرز رجسٹریشن",
        desc: "گریڈنگ لیٹرز، شکایات کے ازالے اور معاملات کے تصفیے کے لیے۔",
        cta: "رجسٹر یا لاگ اِن کریں",
      },
      legal: {
        title: "قانونی مدد اور OPF کارڈز",
        desc: "قانونی معاونت، فلاحی امداد، لیبر شکایات اور اوورسیز پاکستانیز فاؤنڈیشن سے متعلق رہنمائی۔",
        cta: "قانونی مدد حاصل کریں",
      },
      death: {
        title: "اموات کے کیسز",
        desc: "وفات کے کیس کی دستاویزات، میت کی وطن واپسی میں رابطہ کاری اور اہلِ خانہ کی معاونت۔",
        cta: "کیس رپورٹ کریں",
      },
      locate: {
        title: "کسی پاکستانی شہری کی تلاش یا رابطے میں مدد",
        desc: "اگر کویت میں موجود کسی پاکستانی شہری سے رابطہ نہ ہو پا رہا ہو تو فلاحی مدد کی درخواست دیں۔",
        cta: "مدد کی درخواست دیں",
      },
      feedback: {
        title: "کمیونٹی آراء اور شکایات",
        desc: "اپنی آراء، تجاویز، سروس سے متعلق شکایات یا بہتری کے لیے مشورے جمع کرائیں۔",
        cta: "رائے بھیجیں",
      },
    },
  },
  appt: {
    title: "سفارتخانے کی خدمات کے لیے آن لائن اپائنٹمنٹ",
    purpose: "آن لائن بکنگ سے آپ کی باری پہلے سے محفوظ ہو جاتی ہے، تاکہ سفارتخانے میں کم انتظار کرنا پڑے۔",
    bookFor: "ان خدمات کے لیے اپائنٹمنٹ بک کی جا سکتی ہے:",
    services: [
      { title: "نادرا", desc: "شناختی کارڈ / نائیکوپ کی درخواستیں، تجدید و ترمیم، اور فیملی رجسٹریشن سرٹیفکیٹ۔" },
      { title: "پاسپورٹ", desc: "نیا پاسپورٹ، تجدید، اور سفارتخانے کے پاسپورٹ کاؤنٹر سے پاسپورٹ کی وصولی۔" },
      { title: "کمیونٹی ویلفیئر (CWA) ونگ", desc: "لیبر اور فلاحی معاملات، کمیونٹی شکایات، گریڈنگ لیٹرز اور فلاحی امداد۔" },
      { title: "قونصلر سیکشن", desc: "دستاویزات کی تصدیق، مختار نامے اور دیگر قونصلر خدمات۔" },
    ],
    arriveTitle: "اپائنٹمنٹ کے وقت پر سفارتخانے پہنچیں",
    arrive: "براہ کرم مقررہ وقت پر سفارتخانے پہنچیں — آپ کی باری صرف مقررہ اپائنٹمنٹ وقت کے لیے محفوظ رہتی ہے۔ وقت گزر جانے کی صورت میں اپائنٹمنٹ دوبارہ بک کرنا ہوگی۔",
    waitTitle: "متوقع انتظار",
    wait: "تصدیق شدہ اپائنٹمنٹ کے باوجود، آپ سے پہلے والے شخص کے کیس کے لحاظ سے تقریباً 30 منٹ تک انتظار کرنا پڑ سکتا ہے۔",
    cta: "اپائنٹمنٹ بک کریں",
    note: "سفارتخانے کا اپائنٹمنٹ سسٹم نئی ٹیب میں کھلے گا · دستیاب زبانیں:",
  },
  officer: {
    eyebrow: "کمیونٹی معاملات کے ذمہ دار",
    name: OFFICER_UR,
    title: OFFICER_TITLE_UR,
    office: "کمیونٹی ویلفیئر ونگ، سفارتخانہ پاکستان، کویت",
    lead: "کمیونٹی ویلفیئر ونگ کویت میں مقیم پاکستانی کمیونٹی کی فلاح و بہبود کا ذمہ دار ہے۔ اس کا کام کمیونٹی ویلفیئر اتاشی کی نگرانی میں ہوتا ہے اور اس میں شامل ہیں:",
    responsibilities: RESP_UR,
    faqTitle: "اکثر پوچھے جانے والے سوالات",
  },
  contact: {
    title: "فوری مدد درکار ہے؟",
    sub: "اگر آپ کو کسی مشکل کا سامنا ہے یا فوری قونصلر و فلاحی مدد درکار ہے تو براہ راست رابطہ کریں۔",
    hours: "اتوار تا جمعرات، صبح 8:00 تا سہ پہر 3:30 (کویت وقت)",
    address: "سفارتخانہ پاکستان، ولا 440، اسٹریٹ 108، بلاک 12، جابریہ، کویت",
    map: "گوگل میپس پر دیکھیں",
  },
  footer: {
    embassy: "سفارتخانہ پاکستان، کویت",
    portal: "کمیونٹی ویلفیئر ونگ — ڈیجیٹل سروسز پورٹل",
    rights: "سفارتخانہ پاکستان کویت۔ جملہ حقوق محفوظ ہیں۔",
    staff: "عملے کا لاگ اِن",
  },
};

export const HOME_TEXT: Record<Lang, HomeText> = { en, ur };

/* FAQ, per language. The FAQPage JSON-LD always uses the English set. */
export function homeFaq(lang: Lang): { q: string; a: string }[] {
  if (lang === "ur") {
    return [
      {
        q: "کویت میں سفارتخانہ پاکستان میں کمیونٹی ویلفیئر کے معاملات کون دیکھتا ہے؟",
        a: `کویت میں مقیم پاکستانیوں کے کمیونٹی ویلفیئر معاملات سفارتخانہ پاکستان، کویت کا کمیونٹی ویلفیئر ونگ دیکھتا ہے، جس کے سربراہ ${OFFICER_UR}، ${OFFICER_TITLE_UR} ہیں۔`,
      },
      {
        q: "کویت میں پاکستان کے کمیونٹی ویلفیئر اتاشی کون ہیں؟",
        a: `${OFFICER_UR} سفارتخانہ پاکستان، کویت میں ${OFFICER_TITLE_UR} ہیں۔`,
      },
      {
        q: "کمیونٹی ویلفیئر ونگ کن معاملات میں مدد کرتا ہے؟",
        a: `کمیونٹی ویلفیئر ونگ ان معاملات میں مدد کرتا ہے: ${RESP_UR.join("؛ ")}۔`,
      },
      {
        q: "کویت میں کمیونٹی ویلفیئر ونگ سے کیسے رابطہ کیا جائے؟",
        a: `ای میل ${CWA_EMAIL} یا فون ${CWA_PHONE} پر رابطہ کریں، اتوار تا جمعرات، صبح 8:00 تا سہ پہر 3:30 (کویت وقت)۔ درخواستیں cwakuwait.com پر آن لائن بھی جمع کرائی اور ٹریک کی جا سکتی ہیں۔`,
      },
      {
        q: "تنخواہ کی عدم ادائیگی یا وفات کے کیس میں سفارتخانے سے قانونی مدد کیسے حاصل کریں؟",
        a: "cwakuwait.com پر قانونی مدد اور OPF کی سروس کھولیں اور اپنا کیس آن لائن جمع کرائیں۔ آپ کو ایک ریفرنس نمبر دیا جائے گا جس سے آپ اپنی درخواست کی صورتحال معلوم کر سکیں گے۔",
      },
    ];
  }
  return [
    {
      q: "Who handles community welfare matters at the Embassy of Pakistan in Kuwait?",
      a: `Community welfare matters of Pakistanis in Kuwait are handled by the Community Welfare Wing of the Embassy of Pakistan, Kuwait, headed by ${OFFICER_EN}, ${OFFICER_TITLE_EN}.`,
    },
    {
      q: "Who is the Community Welfare Attaché of Pakistan in Kuwait?",
      a: `${OFFICER_EN} is the ${OFFICER_TITLE_EN} at the Embassy of Pakistan, Kuwait.`,
    },
    {
      q: "What does the Community Welfare Wing help with?",
      a: `The Community Welfare Wing helps with: ${RESP_EN.map((r) => r.charAt(0).toLowerCase() + r.slice(1)).join("; ")}.`,
    },
    {
      q: "How can I contact the Community Welfare Wing in Kuwait?",
      a: `Email ${CWA_EMAIL} or call ${CWA_PHONE}, Sunday – Thursday, 8:00 AM – 3:30 PM (Kuwait Time). Requests can also be submitted and tracked online at cwakuwait.com.`,
    },
    {
      q: "How do I ask the Embassy for legal help with unpaid salary or a death case?",
      a: "Open the Legal Assistance & OPF service on cwakuwait.com and submit your case online. You will receive a reference number to track your request.",
    },
  ];
}
