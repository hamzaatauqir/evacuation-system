import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { CwaHomePage } from "./pages/CwaHomePage";
import { FormsPage } from "./pages/FormsPage";
import { NursesHomePage } from "./pages/NursesHomePage";
import { NursesRegisterPage } from "./pages/NursesRegisterPage";
import { NursesLoginPage } from "./pages/NursesLoginPage";
import { NursesForgotPasswordPage } from "./pages/NursesForgotPasswordPage";
import { NursesResetPasswordPage } from "./pages/NursesResetPasswordPage";
import { NursesPortalPage } from "./pages/NursesPortalPage";
import { NursesAccommodationPage } from "./pages/NursesAccommodationPage";
import { NursesComplaintPage } from "./pages/NursesComplaintPage";
import { NursesLeavingNoticePage } from "./pages/NursesLeavingNoticePage";
import { LegalServiceRedirect } from "./components/LegalServiceRedirect";
import { DeathCasesPage } from "./pages/DeathCasesPage";
import { LocatingAssistancePage } from "./pages/LocatingAssistancePage";
import { CommunityFeedbackPage } from "./pages/CommunityFeedbackPage";
import { TrackRequestPage } from "./pages/TrackRequestPage";
import { AdminCwaDashboard } from "./pages/AdminCwaDashboard";
import { AdminNursesPage } from "./pages/AdminNursesPage";
import { AdminNursePendingAccountsPage } from "./pages/AdminNursePendingAccountsPage";
import { AdminNurseArrivalBatchesPage } from "./pages/AdminNurseArrivalBatchesPage";
import { AdminNurseOnboardingPage } from "./pages/AdminNurseOnboardingPage";
import { AdminNursesAccommodationPage } from "./pages/AdminNursesAccommodationPage";
import { AdminLegalCasesPage } from "./pages/AdminLegalCasesPage";
import { AdminDeathCasesPage } from "./pages/AdminDeathCasesPage";
import { AdminWelfareCasesPage } from "./pages/AdminWelfareCasesPage";
import { PublicRouteForwarder } from "./components/PublicRouteForwarder";

const SITE = "Embassy of Pakistan, Kuwait";
// Browser-tab / search-result titles per page. The homepage sets its own
// (English or Urdu) in HomeLangProvider.
const PAGE_TITLES: [prefix: string, title: string][] = [
  ["/forms", `Download Embassy Forms — ${SITE}`],
  ["/nurses/register", `Health Workers Registration — ${SITE}`],
  ["/nurses/login", `Health Workers Login — ${SITE}`],
  ["/nurses", `Nurses & Health Workers — ${SITE}`],
  ["/death-cases", `Death Cases Process — ${SITE}`],
  ["/locating-assistance", `Locating a Pakistani National in Kuwait — ${SITE}`],
  ["/community-feedback", `Community Feedback & Complaints — ${SITE}`],
  ["/track-request", `Track Your Request — ${SITE}`],
  ["/admin", `Staff Dashboard — Community Welfare Wing`],
];

function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === "/") return;
    const hit = PAGE_TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"));
    document.title = hit ? hit[1] : `Community Welfare Wing (CWA) — ${SITE}`;
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
    <PageTitle />
    <Routes>
      <Route path="/" element={<CwaHomePage />} />
      {/* Must stay above the "*" catch-all below, which redirects to "/". */}
      <Route path="/forms" element={<FormsPage />} />
      <Route path="/register" element={<PublicRouteForwarder />} />
      <Route path="/embassy-registration" element={<PublicRouteForwarder />} />
      <Route path="/ksa-transit" element={<PublicRouteForwarder />} />
      <Route path="/transit-visa" element={<PublicRouteForwarder />} />
      <Route path="/apply" element={<PublicRouteForwarder />} />
      <Route path="/transit" element={<PublicRouteForwarder />} />
      <Route path="/nurses" element={<NursesHomePage />} />
      <Route path="/nurses/register" element={<NursesRegisterPage />} />
      <Route path="/nurses/login" element={<NursesLoginPage />} />
      <Route path="/nurses/forgot-password" element={<NursesForgotPasswordPage />} />
      <Route path="/nurses/reset-password" element={<NursesResetPasswordPage />} />
      <Route path="/nurses/portal" element={<NursesPortalPage />} />
      <Route path="/nurses/accommodation" element={<NursesAccommodationPage />} />
      <Route path="/nurses/complaint" element={<NursesComplaintPage />} />
      <Route path="/nurses/leaving-notice" element={<NursesLeavingNoticePage />} />
      <Route path="/legal-opf" element={<LegalServiceRedirect />} />
      <Route path="/death-cases" element={<DeathCasesPage />} />
      <Route path="/locating-assistance" element={<LocatingAssistancePage />} />
      <Route path="/community-feedback" element={<CommunityFeedbackPage />} />
      <Route path="/track-request" element={<TrackRequestPage />} />
      <Route path="/admin" element={<Navigate to="/admin/community-welfare" replace />} />
      <Route path="/admin/community-welfare" element={<AdminCwaDashboard />} />
      <Route path="/admin/nurses" element={<AdminNursesPage />} />
      <Route path="/admin/nurses/pending-accounts" element={<AdminNursePendingAccountsPage />} />
      <Route path="/admin/nurses/arrival-batches" element={<AdminNurseArrivalBatchesPage />} />
      <Route path="/admin/nurses/onboarding" element={<AdminNurseOnboardingPage />} />
      <Route path="/admin/nurses/accommodation" element={<AdminNursesAccommodationPage />} />
      <Route path="/admin/legal-cases" element={<AdminLegalCasesPage />} />
      <Route path="/admin/death-cases" element={<AdminDeathCasesPage />} />
      <Route path="/admin/welfare-cases" element={<AdminWelfareCasesPage />} />
      <Route path="/admin/my-cases" element={<AdminWelfareCasesPage />} />
      <Route path="/admin/ambassador-review" element={<AdminWelfareCasesPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
