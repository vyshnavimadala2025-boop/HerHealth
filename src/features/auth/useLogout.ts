import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { signOut } from '@/features/auth/authService'
import { clearBaseline } from '@/features/interactionIntelligence/baselineStore'
import { resetInteractionIntelligenceConsent } from '@/features/interactionIntelligence/consent'

export function useLogout() {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const navigate = useNavigate()

  const logout = async () => {
    setIsLoggingOut(true)
    try {
      await signOut()

      // Stage 7A (P1-2) — clears feature-local Interaction Intelligence
      // data so a subsequent user on a shared device never encounters the
      // previous user's consent/baseline state. Only reached once signOut()
      // has already succeeded, so a failed logout attempt never touches a
      // still-logged-in user's own local state. Both underlying functions
      // already swallow their own storage errors (same non-fatal pattern as
      // every other clear/reset in this feature); wrapped again here so a
      // hypothetical future change to either can never block the logout
      // confirmation below.
      try {
        clearBaseline()
        resetInteractionIntelligenceConsent()
      } catch {
        // Non-fatal — logout itself has already succeeded.
      }

      toast.success('You have been logged out.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.')
      setIsLoggingOut(false)
    }
  }

  return { logout, isLoggingOut }
}
