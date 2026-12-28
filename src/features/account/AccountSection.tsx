import { LogOut, UserCog } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { useLogout } from '@/features/auth/useLogout'
import DeleteAccountDialog from '@/features/account/DeleteAccountDialog'

function AccountSection() {
  const { logout, isLoggingOut } = useLogout()

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UserCog className="size-4" aria-hidden="true" />
          </div>
          <CardTitle>Account</CardTitle>
        </div>
        <CardDescription>Manage your session and account.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Button
          variant="outline"
          onClick={logout}
          disabled={isLoggingOut}
          className="w-full sm:w-auto"
        >
          <LogOut />
          {isLoggingOut ? 'Logging out…' : 'Log out'}
        </Button>

        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3">
          <p className="text-sm font-medium">Delete account</p>
          <p className="text-caption text-muted-foreground">
            Permanently closes your account and deletes your login, profile, all of your wellness
            data and the feedback you have sent us. This cannot be undone.
          </p>
          <p className="text-caption text-muted-foreground">
            To delete only your wellness data and keep your account, use the Data &amp; Privacy
            section below.
          </p>
          <DeleteAccountDialog />
        </div>
      </CardContent>
    </Card>
  )
}

export default AccountSection
