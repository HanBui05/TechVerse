import type { ComponentType, ReactNode } from 'react'
import { Link, useInRouterContext } from 'react-router-dom'
import {
  Banknote,
  BookOpen,
  ChevronRight,
  LayoutDashboard,
  MessagesSquare,
  Percent,
  Receipt,
  ShieldCheck,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react'
import { cn } from 'cn'
import type { Language } from '../../types/preferences'

export type AdminNavItem = {
  to: string
  label: string
  icon: ComponentType<{ className?: string }>
}

/** Router-safe link: uses React Router <Link> inside the app, falls back to <a> in standalone unit tests without a Router. */
export function AdminLink({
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

export function adminPeopleLinks(language: Language): AdminNavItem[] {
  const vi = language === 'vi'
  return [
    { to: '/admin', label: vi ? 'Tổng quan' : 'Overview', icon: LayoutDashboard },
    { to: '/admin/author-applications', label: vi ? 'Hồ sơ tác giả' : 'Author applications', icon: UserCheck },
    { to: '/admin/users', label: vi ? 'Quản lý người dùng' : 'Manage users', icon: Users },
  ]
}

export function adminContentLinks(language: Language): AdminNavItem[] {
  const vi = language === 'vi'
  return [
    { to: '/admin', label: vi ? 'Tổng quan' : 'Overview', icon: LayoutDashboard },
    { to: '/admin/topics', label: vi ? 'Chủ đề' : 'Topics', icon: BookOpen },
    { to: '/admin/tags', label: vi ? 'Thẻ' : 'Tags', icon: Tag },
    { to: '/forum', label: vi ? 'Hỏi đáp' : 'Q&A', icon: MessagesSquare },
  ]
}

export function adminFinanceLinks(language: Language): AdminNavItem[] {
  const vi = language === 'vi'
  return [
    { to: '/admin', label: vi ? 'Tổng quan' : 'Overview', icon: LayoutDashboard },
    { to: '/admin/orders', label: vi ? 'Đơn hàng' : 'Orders', icon: Receipt },
    { to: '/admin/revenue', label: vi ? 'Doanh thu' : 'Revenue', icon: TrendingUp },
    { to: '/admin/commission', label: vi ? 'Hoa hồng' : 'Commission', icon: Percent },
    { to: '/admin/payouts', label: vi ? 'Chi trả tác giả' : 'Author payouts', icon: Banknote },
  ]
}

/** Full-bleed Admin command header shared across all Admin console pages for visual cohesion and quick cross-section navigation. */
export function AdminHeader({
  section,
  icon: Icon = ShieldCheck,
  title,
  titleExtra,
  description,
  actions,
  links,
  activePath,
  language = 'vi',
}: {
  section: string
  icon?: ComponentType<{ className?: string }>
  title: string
  titleExtra?: ReactNode
  description?: string
  actions?: ReactNode
  links?: AdminNavItem[]
  activePath?: string
  language?: Language
}) {
  const vi = language === 'vi'
  return (
    <header className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <AdminLink
                to="/admin"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-0.5 font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ShieldCheck className="size-3.5 text-accent-text" aria-hidden />
                {vi ? 'Quản trị' : 'Admin'}
              </AdminLink>
              <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 font-semibold text-accent-text">
                <Icon className="size-3.5" aria-hidden />
                {section}
              </span>
            </div>

            <h1 className="flex flex-wrap items-baseline gap-2.5 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              <span>{title}</span>
              {titleExtra}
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

        {links && links.length > 0 && (
          <nav
            aria-label={vi ? 'Điều hướng quản trị' : 'Admin navigation'}
            className="flex flex-wrap items-center gap-1.5 pt-1"
          >
            {links.map(item => {
              const active = activePath === item.to
              const ItemIcon = item.icon
              return (
                <AdminLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                    active
                      ? 'border-primary-soft-border bg-primary-soft font-semibold text-accent-text'
                      : 'border-border bg-card/80 text-muted-foreground hover:border-primary/40 hover:bg-card hover:text-foreground',
                  )}
                >
                  <ItemIcon className="size-3.5 shrink-0" aria-hidden />
                  {item.label}
                </AdminLink>
              )
            })}
          </nav>
        )}
      </div>
    </header>
  )
}
