import { lazy, Suspense, useState } from 'react'
import ProfileInfoForm from '@/features/account/ProfileInfoForm'
import ChangePasswordForm from '@/features/account/ChangePasswordForm'
import AccountSection from '@/features/account/AccountSection'
import DataPrivacySection from '@/features/dataPrivacy/DataPrivacySection'
import PageHeader from '@/components/shared/PageHeader'
import PrivacyBadge from '@/components/shared/PrivacyBadge'
import AiConsentSettings from '@/features/aiIntelligence/AiConsentSettings'
import { FEATURE_SIRILA_CHAT } from '@/features/aiIntelligence/constants'
import AppearanceSettings from '@/features/theme/AppearanceSettings'
import Main from '@/components/shared/Main'

// Dev-only CareBox preview entry: removed from production builds.
const CareBoxPreviewEntry = import.meta.env.DEV ? lazy(() => import('@/features/carebox/preview/CareBoxPreviewEntry')) : null

function ProfilePage() {
  // Remounts the profile summary after wellness data is deleted, so the reset
  // age range and tracking preferences are re-read from the server.
  const [profileVersion, setProfileVersion] = useState(0)

  return (
    <Main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <PageHeader
        title="Profile & Account"
        captions={[
          'Your profile information is private to your account. SIRILA does not expose your profile information publicly, and sensitive account details are only shown here.',
        ]}
      />
      <PrivacyBadge label="Visible only to you — never shared or made public" />

      <div id="account-settings" className="flex scroll-mt-24 flex-col gap-6">
        <ProfileInfoForm key={profileVersion} />
        <AppearanceSettings />
        <ChangePasswordForm />
        <AccountSection />
      </div>
      <div id="privacy" className="flex scroll-mt-24 flex-col gap-6">
        <DataPrivacySection onWellnessDataDeleted={() => setProfileVersion((v) => v + 1)} />
        {FEATURE_SIRILA_CHAT && <AiConsentSettings />}
        {CareBoxPreviewEntry && (
          <Suspense fallback={null}>
            <CareBoxPreviewEntry variant="profile" />
          </Suspense>
        )}
      </div>
    </Main>
  )
}

export default ProfilePage
