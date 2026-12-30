import { useEffect, useRef, useState } from 'react'
import { Wind } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { BREATHING_PHASES, BREATHING_ROUNDS } from '@/features/stressRecovery/breathingPhases'

type Phase = (typeof BREATHING_PHASES)[number]

/**
 * One-minute paced breathing (in 4 s, out 6 s, six rounds). Client-only;
 * nothing is saved. The current phase is announced politely; with reduced
 * motion the circle stays still and only the text and countdown change.
 */
function BreathingExercise() {
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [round, setRound] = useState(1)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState<number>(BREATHING_PHASES[0].seconds)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!running) return
    timer.current = setInterval(() => {
      setSecondsLeft((left) => (left > 1 ? left - 1 : 0))
    }, 1000)
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [running])

  useEffect(() => {
    if (!running || secondsLeft > 0) return
    const nextPhase = phaseIndex + 1
    if (nextPhase < BREATHING_PHASES.length) {
      setPhaseIndex(nextPhase)
      setSecondsLeft(BREATHING_PHASES[nextPhase].seconds)
    } else if (round < BREATHING_ROUNDS) {
      setRound(round + 1)
      setPhaseIndex(0)
      setSecondsLeft(BREATHING_PHASES[0].seconds)
    } else {
      setRunning(false)
      setFinished(true)
    }
  }, [running, secondsLeft, phaseIndex, round])

  const start = () => {
    setRound(1)
    setPhaseIndex(0)
    setSecondsLeft(BREATHING_PHASES[0].seconds)
    setFinished(false)
    setRunning(true)
  }

  const stop = () => {
    setRunning(false)
    setFinished(false)
  }

  const phase: Phase = BREATHING_PHASES[phaseIndex]
  const inhaling = running && phase.key === 'in'

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Wind className="size-4" aria-hidden="true" />
          </div>
          <CardTitle>One-minute breathing</CardTitle>
        </div>
        <CardDescription>
          A slow breathing pace: in for 4 seconds, out for 6, six times. Breathe gently; stop if you feel dizzy or unwell.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        <div className="flex size-40 items-center justify-center">
          <div
            aria-hidden="true"
            className={cn(
              'flex items-center justify-center rounded-full bg-primary/20 ring-1 ring-primary/40 transition-all ease-in-out motion-reduce:transition-none',
              inhaling ? 'size-40 duration-[4000ms]' : running ? 'size-20 duration-[6000ms]' : 'size-24 duration-500',
              'motion-reduce:size-28',
            )}
          />
        </div>
        <p aria-live="polite" className="min-h-6 text-center font-display text-xl text-foreground">
          {running ? phase.label : finished ? 'Done. Notice how you feel.' : 'Ready when you are'}
        </p>
        {running && (
          <p className="text-caption text-muted-foreground">
            <span aria-hidden="true">{secondsLeft}</span>
            <span className="sr-only">
              {secondsLeft} seconds left in this breath.
            </span>{' '}
            · Round {round} of {BREATHING_ROUNDS}
          </p>
        )}
        <Button type="button" className="min-h-11" variant={running ? 'outline' : 'default'} onClick={running ? stop : start}>
          {running ? 'Stop' : finished ? 'Start again' : 'Start'}
        </Button>
      </CardContent>
    </Card>
  )
}

export default BreathingExercise
