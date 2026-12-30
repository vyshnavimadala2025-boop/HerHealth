import { useContext, type ComponentProps, type ReactNode } from 'react'
import { MainLandmarkContext } from '@/components/shared/mainLandmarkContext'

/**
 * A page's main content. Renders a real <main> landmark only when no
 * ancestor already provides one, and a plain <div> with the same props
 * otherwise, so a page has exactly one main landmark (WCAG 1.3.1, 4.1.2)
 * whether it is rendered inside AppShell/AdminShell, full-screen
 * (login, onboarding, 404) or on its own in a test.
 */
function Main({ children, ...props }: ComponentProps<'main'>) {
  const insideMain = useContext(MainLandmarkContext)
  if (insideMain) {
    return <div {...(props as ComponentProps<'div'>)}>{children}</div>
  }
  return (
    <main {...props}>
      <MainLandmarkContext.Provider value={true}>{children}</MainLandmarkContext.Provider>
    </main>
  )
}

/** Marks everything below as already inside the page's <main> (used by the app shells). */
export function InsideMainLandmark({ children }: { children: ReactNode }) {
  return <MainLandmarkContext.Provider value={true}>{children}</MainLandmarkContext.Provider>
}

export default Main
