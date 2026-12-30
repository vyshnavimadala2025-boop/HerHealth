import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import AppShell from '@/components/layout/AppShell'
import RouteFallback from '@/components/shared/RouteFallback'
import HomePage from '@/pages/HomePage'
import ProtectedRoute from '@/features/auth/ProtectedRoute'
import PublicOnlyRoute from '@/features/auth/PublicOnlyRoute'
import OnboardingGuard from '@/features/onboarding/OnboardingGuard'
import RequireOnboarding from '@/features/onboarding/RequireOnboarding'
import AdminAuthProvider from '@/features/admin/adminAuth/AdminAuthProvider'
import RequireAdmin from '@/features/admin/adminAuth/RequireAdmin'
import RequireFeature from '@/features/featureAvailability/RequireFeature'
import PaymentsPausedPage from '@/features/featureAvailability/PaymentsPausedPage'
import AdminShell from '@/components/layout/AdminShell'
import RequireAiPreview from '@/features/aiIntelligence/RequireAiPreview'
import RequireVisualInsight from '@/features/visualInsight/RequireVisualInsight'

/*
 * Route-level code splitting (redesign M3): every page except the landing
 * page is its own chunk, so a visitor downloads only the route they open.
 * Route guards stay eager — they decide access and must not wait on a chunk.
 * Suspense boundaries live inside AppShell / AdminShell so the navigation
 * stays on screen while a page chunk loads.
 */
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const AdminLoginPage = lazy(() => import('@/pages/AdminLoginPage'))
const SignupPage = lazy(() => import('@/pages/SignupPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'))
const CycleTrackerPage = lazy(() => import('@/pages/CycleTrackerPage'))
const JournalPage = lazy(() => import('@/pages/JournalPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const WellnessTrackerPage = lazy(() => import('@/pages/WellnessTrackerPage'))
const FertilityJourneyPage = lazy(() => import('@/pages/FertilityJourneyPage'))
const BabyGrowthPage = lazy(() => import('@/pages/BabyGrowthPage'))
const HormoneBalancePage = lazy(() => import('@/pages/HormoneBalancePage'))
const LifestyleIntelligencePage = lazy(() => import('@/pages/LifestyleIntelligencePage'))
const EnvironmentalWellnessPage = lazy(() => import('@/pages/EnvironmentalWellnessPage'))
const WellnessScorePage = lazy(() => import('@/pages/WellnessScorePage'))
const SymptomExplorerPage = lazy(() => import('@/pages/SymptomExplorerPage'))
const SleepIntelligencePage = lazy(() => import('@/pages/SleepIntelligencePage'))
const NutritionCompanionPage = lazy(() => import('@/pages/NutritionCompanionPage'))
const StressRecoveryPage = lazy(() => import('@/pages/StressRecoveryPage'))
const RecoveryPlannerPage = lazy(() => import('@/pages/RecoveryPlannerPage'))
const PreventiveScreeningPlannerPage = lazy(() => import('@/pages/PreventiveScreeningPlannerPage'))
const PreventiveRemindersPage = lazy(() => import('@/pages/PreventiveRemindersPage'))
const InsightsPage = lazy(() => import('@/pages/InsightsPage'))
const InsightsAiPage = lazy(() => import('@/pages/InsightsAiPage'))
const InsightsWeeklyPage = lazy(() => import('@/pages/InsightsWeeklyPage'))
const InsightsOverviewPage = lazy(() => import('@/pages/InsightsOverviewPage'))
const InsightsTrendsPage = lazy(() => import('@/pages/InsightsTrendsPage'))
const InsightsHistoryPage = lazy(() => import('@/pages/InsightsHistoryPage'))
const InsightsRecommendationsPage = lazy(() => import('@/pages/InsightsRecommendationsPage'))
const InsightsReportsPage = lazy(() => import('@/pages/InsightsReportsPage'))
const KnowledgeHubPage = lazy(() => import('@/pages/KnowledgeHubPage'))
const WomensHealthArticlePage = lazy(() => import('@/pages/WomensHealthArticlePage'))
const ComingSoonPage = lazy(() => import('@/pages/ComingSoonPage'))
const HelpCenterPage = lazy(() => import('@/pages/HelpCenterPage'))
const ReleaseNotesPage = lazy(() => import('@/pages/ReleaseNotesPage'))
const GoalsPage = lazy(() => import('@/pages/GoalsPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const SubscriptionPage = lazy(() => import('@/pages/SubscriptionPage'))
const BillingHistoryPage = lazy(() => import('@/pages/BillingHistoryPage'))
const InteractionIntelligencePage = lazy(() => import('@/pages/InteractionIntelligencePage'))
const FeedbackPage = lazy(() => import('@/pages/FeedbackPage'))
const DesignSystemPage = lazy(() => import('@/pages/DesignSystemPage'))
// CareBox Stage 2 prototype (illustrative data, no backend). Development builds only:
// in production this is null, so neither the route nor the chunk exists.
const CareBoxPrototypePage = import.meta.env.DEV ? lazy(() => import('@/pages/CareBoxPrototypePage')) : null
// Activity & Water (P1). Development builds only until its draft migration is approved and applied.
const ActivityPage = import.meta.env.DEV ? lazy(() => import('@/pages/ActivityPage')) : null
const PrivacyPage = lazy(() => import('@/pages/PrivacyPage'))
const TermsPage = lazy(() => import('@/pages/TermsPage'))
const MedicalDisclaimerPage = lazy(() => import('@/pages/MedicalDisclaimerPage'))
const AboutPage = lazy(() => import('@/pages/AboutPage'))
const HowItWorksPage = lazy(() => import('@/pages/HowItWorksPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminOverviewPage'))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'))
const AdminPlansPage = lazy(() => import('@/pages/admin/AdminPlansPage'))
const AdminSubscriptionsPage = lazy(() => import('@/pages/admin/AdminSubscriptionsPage'))
const AdminUserDetailPage = lazy(() => import('@/pages/admin/AdminUserDetailPage'))
const AdminFeatureUsagePage = lazy(() => import('@/pages/admin/AdminFeatureUsagePage'))
const AdminActivityPage = lazy(() => import('@/pages/admin/AdminActivityPage'))
const AdminFeedbackPage = lazy(() => import('@/pages/admin/AdminFeedbackPage'))
const AdminPlatformHealthPage = lazy(() => import('@/pages/admin/AdminPlatformHealthPage'))
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminSettingsPage'))
const AiIntelligenceHomePage = lazy(() => import('@/pages/ai/AiIntelligenceHomePage'))
const AiSymptomJournalPage = lazy(() => import('@/pages/ai/AiSymptomJournalPage'))
const AiConversationPage = lazy(() => import('@/pages/ai/AiConversationPage'))
const VisualInsightPage = lazy(() => import('@/features/visualInsight/VisualInsightPage'))

// Development builds only: warns when the dev server targets a non-local
// Supabase (see scripts/dev-local.sh). Null in production, so not bundled.
const DevSupabaseTargetBanner = import.meta.env.DEV ? lazy(() => import('@/features/devSafety/DevSupabaseTargetBanner')) : null

function App() {
  return (
    <>
      {DevSupabaseTargetBanner && (
        <Suspense fallback={null}>
          <DevSupabaseTargetBanner url={import.meta.env.VITE_SUPABASE_URL} />
        </Suspense>
      )}
      <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<AppShell variant="public" />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          {CareBoxPrototypePage && <Route path="/design-system/carebox" element={<CareBoxPrototypePage mode="all" />} />}
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/medical-disclaimer" element={<MedicalDisclaimerPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
        </Route>

        {/*
          Login/Signup render full-screen outside AppShell (no marketing
          navbar/footer) for the immersive split-screen auth experience —
          still gated by the same PublicOnlyRoute redirect-if-authenticated
          guard used everywhere else.
        */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        {/*
          Admin Login — a distinct entry point (not a second auth system):
          same supabase.auth.signInWithPassword() call as /login, via the
          same authService.signIn(). Deliberately NOT wrapped in
          PublicOnlyRoute (which would redirect an already-authenticated
          visitor to /dashboard) — AdminLoginPage handles the
          already-authenticated case itself, redirecting to /admin so the
          real guard (RequireAdmin, further below) makes the actual call.
          The route itself grants nothing; /admin remains protected by
          ProtectedRoute + RequireAdmin regardless of how it's reached.
        */}
        <Route path="/admin-login" element={<AdminLoginPage />} />

        {/*
          Onboarding renders full-screen outside AppShell too (same reason
          as Login/Signup above) — still gated by the same ProtectedRoute +
          OnboardingGuard used before this change.
        */}
        <Route element={<ProtectedRoute />}>
          <Route element={<OnboardingGuard />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>
        </Route>

        <Route element={<AppShell variant="authenticated" />}>
          <Route element={<ProtectedRoute />}>
            <Route element={<RequireOnboarding />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/cycle-tracker" element={<CycleTrackerPage />} />
              <Route path="/journal" element={<JournalPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/wellness-tracker" element={<WellnessTrackerPage />} />
              <Route path="/fertility-journey" element={<FertilityJourneyPage />} />
              <Route path="/baby-growth" element={<BabyGrowthPage />} />
              <Route path="/hormone-balance" element={<HormoneBalancePage />} />
              <Route path="/symptom-explorer" element={<SymptomExplorerPage />} />
              <Route path="/lifestyle-intelligence" element={<LifestyleIntelligencePage />} />
              <Route path="/sleep-intelligence" element={<SleepIntelligencePage />} />
              <Route path="/nutrition-companion" element={<NutritionCompanionPage />} />
              <Route path="/stress-recovery" element={<StressRecoveryPage />} />
              <Route path="/recovery-planner" element={<RecoveryPlannerPage />} />
              <Route path="/preventive-screening-planner" element={<PreventiveScreeningPlannerPage />} />
              <Route path="/preventive-reminders" element={<PreventiveRemindersPage />} />
              <Route path="/environmental-wellness" element={<EnvironmentalWellnessPage />} />
              <Route path="/wellness-score" element={<WellnessScorePage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              {/*
                Payments are paused (src/features/featureAvailability/
                featureAvailability.ts): both subscription routes render a
                calm "paused" notice instead of plan, checkout or billing
                UI, so no held subscription/payment backend is called. The
                page components themselves are kept, not deleted.
              */}
              <Route element={<RequireFeature feature="payments" fallback={<PaymentsPausedPage />} />}>
                <Route path="/subscription" element={<SubscriptionPage />} />
                <Route path="/subscription/history" element={<BillingHistoryPage />} />
              </Route>
              {/*
                Interaction Intelligence is disabled by default (central
                feature-availability config). The former client-side
                RequireEntitlement gate was removed here: it read the held
                subscription schema (0042–0046) and was never a security
                boundary. RequireEntitlement itself is kept in the codebase.
              */}
              <Route element={<RequireFeature feature="interactionIntelligence" redirectTo="/dashboard" />}>
                <Route path="/interaction-intelligence" element={<InteractionIntelligencePage />} />
              </Route>
              <Route path="/insights" element={<InsightsPage />} />
              <Route path="/insights/ai" element={<InsightsAiPage />} />
              <Route path="/insights/weekly" element={<InsightsWeeklyPage />} />
              <Route path="/insights/overview" element={<InsightsOverviewPage />} />
              <Route path="/insights/trends" element={<InsightsTrendsPage />} />
              <Route path="/insights/history" element={<InsightsHistoryPage />} />
              <Route path="/insights/recommendations" element={<InsightsRecommendationsPage />} />
              <Route path="/insights/reports" element={<InsightsReportsPage />} />
              <Route path="/learn" element={<KnowledgeHubPage />} />
              <Route path="/womens-health" element={<WomensHealthArticlePage />} />
              <Route path="/help-center" element={<HelpCenterPage />} />
              <Route path="/release-notes" element={<ReleaseNotesPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />
              <Route path="/coming-soon/:slug" element={<ComingSoonPage />} />
              {/* CareBox member preview: development builds only, illustrative data (flag stays 'disabled'). */}
              {CareBoxPrototypePage && <Route path="/carebox" element={<CareBoxPrototypePage mode="member" />} />}
              {ActivityPage && <Route path="/activity" element={<ActivityPage />} />}

              {/*
                SIRILA Intelligence — conversational chat is
                'unavailable' (central feature-availability config): these
                pages stay reachable to explain that and to keep existing
                conversations and saved items viewable, but never offer
                sending. Visual Insight (FEATURE_VISUAL_INSIGHT) stays
                separately disabled. See
                src/features/aiIntelligence/constants.ts.
              */}
              <Route element={<RequireAiPreview />}>
                <Route path="/ai" element={<AiIntelligenceHomePage />} />
                <Route path="/ai/journal" element={<AiSymptomJournalPage />} />
                <Route element={<RequireVisualInsight />}>
                  <Route path="/ai/visual-insight" element={<VisualInsightPage />} />
                </Route>
                <Route path="/ai/:conversationId" element={<AiConversationPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        {/*
          Admin console — a deliberately separate route subtree (own
          AdminShell, not AppShell; no RequireOnboarding, since internal
          admin operators don't go through the patient onboarding flow).
          ProtectedRoute guarantees a session first; AdminAuthProvider then
          checks the database's is_admin() function and RequireAdmin acts
          on the result. Nested here so future /admin/users, /admin/activity,
          etc. can be added as siblings under the same AdminShell.
        */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminAuthProvider />}>
            <Route element={<RequireAdmin />}>
              <Route element={<AdminShell />}>
                <Route path="/admin" element={<AdminOverviewPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                {/* Plan management and subscription views depend on the held 0042–0046 schema — hidden while payments are paused. */}
                <Route element={<RequireFeature feature="payments" redirectTo="/admin" />}>
                  <Route path="/admin/plans" element={<AdminPlansPage />} />
                  <Route path="/admin/subscriptions" element={<AdminSubscriptionsPage />} />
                </Route>
                <Route path="/admin/users/:userId" element={<AdminUserDetailPage />} />
                <Route path="/admin/feature-usage" element={<AdminFeatureUsagePage />} />
                {/* CareBox admin preview: development builds only, illustrative data. */}
                {CareBoxPrototypePage && <Route path="/admin/carebox" element={<CareBoxPrototypePage mode="admin" />} />}
                <Route path="/admin/activity" element={<AdminActivityPage />} />
                <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
                <Route path="/admin/health" element={<AdminPlatformHealthPage />} />
                <Route path="/admin/settings" element={<AdminSettingsPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <Toaster
        richColors
        position="top-center"
        toastOptions={{
          classNames: {
            toast: 'rounded-xl! border! shadow-lg! font-sans!',
          },
        }}
      />
    </>
  )
}

export default App
