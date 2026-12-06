import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Language } from '../types/preferences'

/** Default labels for pages without their own copy. */
export const scrollLabels = (language: Language) => language === 'vi'
  ? { label: 'Lên đầu trang', downLabel: 'Xuống cuối trang' }
  : { label: 'Back to top', downLabel: 'Go to bottom' }

const EDGE = 400
const page = () => document.documentElement

/**
 * Floating bottom-right jump buttons: “back to top” once the page is scrolled past the first screen and,
 * with `downLabel`, “go to bottom” while more than a screen is left below. `className` adjusts the offset
 * (e.g. above a mobile action bar).
 */
export function BackToTopButton({ label, downLabel, className = '' }: { label: string; downLabel?: string; className?: string }) {
  const [shown, setShown] = useState({ up: false, down: false })
  useEffect(() => {
    const update = () => setShown({ up: window.scrollY > EDGE, down: page().scrollHeight - window.scrollY - window.innerHeight > EDGE })
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    // Content that loads after mount changes the height without a scroll event.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(document.body)
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); observer?.disconnect() }
  }, [])
  const down = Boolean(downLabel) && shown.down
  if (!shown.up && !down) return null
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const jump = (name: string, Icon: typeof ArrowUp, top: () => number) =>
    <Button type="button" size="icon" aria-label={name} title={name} onClick={() => window.scrollTo({ top: top(), behavior })}
      className="size-11 rounded-full shadow-lg"><Icon /></Button>
  return <div className={`fixed right-4 z-30 flex flex-col gap-2 sm:right-6 ${className || 'bottom-6'}`}>
    {shown.up && jump(label, ArrowUp, () => 0)}
    {down && jump(downLabel!, ArrowDown, () => page().scrollHeight)}
  </div>
}
