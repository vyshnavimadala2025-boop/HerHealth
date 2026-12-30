import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import ThemeSwitcher from './ThemeSwitcher'

function AppearanceSettings() {
  return (
    <Card id="appearance" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>
          Choose light, dark, or follow your device. Saved on this device only — it is a display preference, not
          account data.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ThemeSwitcher />
      </CardContent>
    </Card>
  )
}

export default AppearanceSettings
