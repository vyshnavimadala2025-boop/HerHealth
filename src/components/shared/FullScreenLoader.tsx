import { Loader2 } from 'lucide-react'
import Main from '@/components/shared/Main'

function FullScreenLoader() {
  return (
    <Main role="status" className="flex flex-1 flex-col items-center justify-center gap-2 p-6">
      <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </Main>
  )
}

export default FullScreenLoader
