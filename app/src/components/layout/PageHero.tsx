import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Skeleton } from '@/components/ui/skeleton'

export type HeroStat = {
  icon: LucideIcon
  value: string | number | null
  label: string
}

const FLOAT_POSITIONS = [
  'top-8 left-[5%] tv-float',
  'top-1/2 -translate-y-1/2 left-[8.5%] tv-float-alt',
  'bottom-8 left-[5%] tv-float',
  'top-8 right-[5%] tv-float-alt',
  'top-1/2 -translate-y-1/2 right-[8.5%] tv-float',
  'bottom-8 right-[5%] tv-float-alt',
] as const

type PageHeroProps = {
  kicker?: string
  kickerIcon?: LucideIcon
  title: ReactNode
  subtitle?: string
  stats?: HeroStat[]
  floating?: ReactNode[]
  actions?: ReactNode
  children?: ReactNode
  compact?: boolean
  className?: string
}

/**
 * Full-bleed edge-to-edge section hero modeled after javabuilder.online:
 * white + soft warm-orange tint wash in Light mode, charcoal dark-gray surface in Dark mode,
 * gently floating flanking icons, two-tone H1, optional floating stat bar, and search/action slot.
 */
export function PageHero({
  kicker,
  kickerIcon: KickerIcon,
  title,
  subtitle,
  stats,
  floating,
  actions,
  children,
  compact = false,
  className,
}: PageHeroProps) {
  return (
    <section className={cn('tv-hero-wash relative w-full overflow-hidden border-b border-border', className)}>
      {floating && floating.slice(0, 6).map((node, index) => (
        <span
          key={index}
          aria-hidden
          className={cn(
            'pointer-events-none absolute hidden select-none opacity-75 dark:opacity-65 lg:flex',
            FLOAT_POSITIONS[index],
          )}
        >
          {node}
        </span>
      ))}

      <div className={cn(
        'tv-cascade relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 text-center sm:px-6 lg:px-8',
        compact ? 'gap-4 py-12 sm:py-14' : 'gap-5 py-14 sm:py-18',
      )}>
        {kicker && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3.5 py-1 text-xs font-semibold text-accent-text">
            {KickerIcon && <KickerIcon className="size-3.5" aria-hidden />}
            {kicker}
          </span>
        )}

        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
          {title}
        </h1>

        {subtitle && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {subtitle}
          </p>
        )}

        {stats && stats.length > 0 && (
          <div className="mt-1 inline-flex w-full max-w-2xl flex-wrap items-stretch justify-center divide-y divide-border rounded-2xl border border-border bg-card shadow-xs sm:w-auto sm:flex-nowrap sm:divide-x sm:divide-y-0 dark:bg-background/80">
            {stats.map(({ icon: Icon, value, label }) => (
              <div key={label} className="flex min-w-40 flex-1 items-center justify-center gap-3 px-5 py-3 sm:flex-none sm:justify-start">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-accent-text">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="flex flex-col text-left">
                  {value === null
                    ? <Skeleton className="h-5 w-10" />
                    : <span className="text-lg font-bold leading-tight whitespace-nowrap text-foreground tabular-nums">{value}</span>}
                  <span className="whitespace-nowrap text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {children}

        {actions && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {actions}
          </div>
        )}
      </div>
    </section>
  )
}

/** Uniform floating icon tile placed symmetrically along the left and right flanks of PageHero. */
export function HeroFloatIcon({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn('flex size-16 items-center justify-center rounded-2xl border border-border/90 bg-card text-accent-text shadow-sm xl:size-18 dark:bg-secondary/80', className)}>
      <Icon className="size-8 xl:size-9" aria-hidden />
    </span>
  )
}

/** Editorial section heading with javabuilder.online's signature 4px vertical accent bar. */
export function SectionHeading({
  title,
  subtitle,
  actionTo,
  actionLabel,
}: {
  title: string
  subtitle?: string
  actionTo?: string
  actionLabel?: string
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1 h-7 w-1 shrink-0 rounded-full bg-primary" />
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {actionTo && actionLabel && (
        <Link
          to={actionTo}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-4 text-xs font-semibold text-accent-text transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {actionLabel}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  )
}
