import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from 'cn'

export function SettingsLayout({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <main className="tw-page flex min-h-svh w-full flex-col pb-12">
    <section className="tv-hero-wash w-full border-b border-border">
      <header className="mx-auto flex w-full max-w-4xl flex-col gap-1.5 px-6 py-8 lg:px-8">
        <span className="inline-flex self-start rounded-full border border-primary-soft-border bg-primary-soft px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[.05em] text-accent-text">TechVerse preferences</span>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </header>
    </section>
    <div className="mx-auto grid w-full max-w-4xl gap-4 px-6 py-8 sm:grid-cols-2 lg:px-8">{children}</div>
  </main>
}

// Selectable option card shared by the theme and language pages; aria-pressed carries the selected state.
export function PreferenceOption({ selected, onSelect, icon, title, description }: { selected: boolean; onSelect: () => void; icon: ReactNode; title: ReactNode; description: string }) {
  return <button type="button" aria-pressed={selected} onClick={onSelect}
    className={cn('relative flex cursor-pointer items-center gap-4 rounded-2xl border border-border bg-card p-5 text-left text-card-foreground shadow-2xs transition-all duration-200 outline-none hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring pointer-coarse:min-h-11 dark:shadow-none',
      selected && 'border-primary bg-primary-soft/60 ring-1 ring-primary/30')}>
    <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-xl transition-colors', selected && 'border-primary-soft-border bg-primary-soft text-accent-text')} aria-hidden="true">{icon}</span>
    <span className="flex min-w-0 flex-col gap-1"><strong className="text-sm font-bold">{title}</strong><small className="text-xs text-muted-foreground">{description}</small></span>
    {selected && <span className="absolute top-3.5 right-3.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs" aria-hidden="true"><Check size={12} /></span>}
  </button>
}
