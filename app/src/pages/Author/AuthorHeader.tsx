import type { ComponentType, ReactNode } from 'react'
import { Link, useInRouterContext } from 'react-router-dom'
import {
  ChevronRight,
  FileText,
  GraduationCap,
  ListChecks,
  MessageSquareQuote,
  MessagesSquare,
  PenTool,
  Wallet,
} from 'lucide-react'
import { cn } from 'cn'
import type { Language } from '../../types/preferences'

export type AuthorNavItem = {
  to: string
  label: string
  icon: ComponentType<{ className?: string }>
}

/** Router-safe link for Author studio navigation (safe in standalone router-less tests). */
export function AuthorLink({
  to,
  className,
  children,
  'aria-current': ariaCurrent,
}: {
  to: string
  className?: string
  children: ReactNode
  'aria-current'?: 'page'
}) {
  const inRouter = useInRouterContext()
  if (inRouter) {
    return (
      <Link to={to} aria-current={ariaCurrent} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <a href={to} aria-current={ariaCurrent} className={className}>
      {children}
    </a>
  )
}

export function authorNavLinks(language: Language): AuthorNavItem[] {
  const vi = language === 'vi'
  return [
    { to: '/author/blogs', label: vi ? 'Bài viết' : 'Articles', icon: FileText },
    { to: '/author/courses', label: vi ? 'Khóa học' : 'Courses', icon: GraduationCap },
    { to: '/author/exercises', label: vi ? 'Bài tập' : 'Exercises', icon: ListChecks },
    { to: '/author/interview-questions', label: vi ? 'Phỏng vấn' : 'Interviews', icon: MessageSquareQuote },
    { to: '/author/revenue', label: vi ? 'Doanh thu' : 'Revenue', icon: Wallet },
    { to: '/forum', label: vi ? 'Hỏi đáp' : 'Q&A', icon: MessagesSquare },
  ]
}

/** Full-bleed Author Studio command header shared across Author workspaces for visual cohesion and fast cross-section navigation. */
export function AuthorHeader({
  section,
  icon: Icon = PenTool,
  title,
  description,
  actions,
  activePath,
  showLinks = true,
  language = 'vi',
}: {
  section: string
  icon?: ComponentType<{ className?: string }>
  title: string
  description?: string
  actions?: ReactNode
  activePath?: string
  showLinks?: boolean
  language?: Language
}) {
  const vi = language === 'vi'
  const links = showLinks ? authorNavLinks(language) : []

  return (
    <header className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <AuthorLink
                to="/author/blogs"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-0.5 font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <PenTool className="size-3.5 text-accent-text" aria-hidden />
                {vi ? 'Không gian tác giả' : 'Author Studio'}
              </AuthorLink>
              <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 font-semibold text-accent-text">
                <Icon className="size-3.5" aria-hidden />
                {section}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>

            {description && (
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>

          {actions && (
            <div className="flex flex-wrap items-center gap-2.5">
              {actions}
            </div>
          )}
        </div>

        {links.length > 0 && (
          <nav
            aria-label={vi ? 'Điều hướng không gian tác giả' : 'Author studio navigation'}
            className="flex flex-wrap items-center gap-1.5 pt-1"
          >
            {links.map(item => {
              const active = activePath === item.to
              const ItemIcon = item.icon
              return (
                <AuthorLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:-translate-y-px active:translate-y-0 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                    active
                      ? 'border-primary-soft-border bg-primary-soft font-semibold text-accent-text shadow-[0_2px_12px_-3px_color-mix(in_srgb,var(--primary)_40%,transparent)]'
                      : 'border-border bg-card/80 text-muted-foreground hover:border-primary-soft-border hover:bg-card hover:text-foreground',
                  )}
                >
                  <ItemIcon className="size-3.5 shrink-0" aria-hidden />
                  {item.label}
                </AuthorLink>
              )
            })}
          </nav>
        )}
      </div>
    </header>
  )
}
