import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Banknote,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Dumbbell,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  MessageSquareQuote,
  MessagesSquare,
  Percent,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Tag,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/hooks/use-mobile'
import { ChartCard, Meter, RankedBars, SplitBar } from '@/components/DashboardCharts'
import { dashboardText, formatCount, formatMoney } from '../../data/dashboardI18n'
import { managementText } from '../../data/managementI18n'
import { dashboard } from '../../services/dashboardService'
import type { DashboardRevenuePeriod } from '../../types/dashboard'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

const shortcuts = [
  {
    path: '/admin/author-applications',
    icon: UserCheck,
    tile: 'bg-primary-soft text-accent-text',
    title: { vi: 'Hồ sơ tác giả', en: 'Author applications' },
    text: { vi: 'Duyệt, từ chối, đình chỉ hoặc khôi phục quyền tác giả trên nền tảng.', en: 'Approve, reject, suspend or restore author access.' },
  },
  {
    path: '/admin/users',
    icon: Users,
    tile: 'bg-tone-blue-bg text-tone-blue-fg',
    title: { vi: 'Quản lý người dùng', en: 'Manage users' },
    text: { vi: 'Tra cứu tài khoản, kiểm tra vai trò và khóa hoặc mở khóa khi cần.', en: 'Search accounts, inspect roles and lock or unlock users.' },
  },
  {
    path: '/admin/topics',
    icon: BookOpen,
    tile: 'bg-tone-amber-bg text-tone-amber-fg',
    title: { vi: 'Chủ đề', en: 'Topics' },
    text: { vi: 'Tạo mới, gán logo công nghệ và quản lý chủ đề học tập toàn hệ thống.', en: 'Create, assign brand icons and manage platform topics.' },
  },
  {
    path: '/admin/tags',
    icon: Tag,
    tile: 'bg-tone-green-bg text-tone-green-fg',
    title: { vi: 'Thẻ', en: 'Tags' },
    text: { vi: 'Chuẩn hóa, sửa đổi và bật tắt các thẻ phân loại cho bài viết và khóa học.', en: 'Organize, edit and toggle tags for articles and courses.' },
  },
  {
    path: '/admin/orders',
    icon: Receipt,
    tile: 'bg-tone-blue-bg text-tone-blue-fg',
    title: { vi: 'Đơn hàng', en: 'Orders' },
    text: { vi: 'Đối chiếu chuyển khoản, kiểm tra giao dịch payOS và đóng cờ thanh toán trùng.', en: 'Reconcile transfers, sync payOS orders and clear duplicate flags.' },
  },
  {
    path: '/admin/revenue',
    icon: TrendingUp,
    tile: 'bg-tone-green-bg text-tone-green-fg',
    title: { vi: 'Doanh thu', en: 'Revenue' },
    text: { vi: 'Xem doanh thu theo khoảng ngày, phân bổ sàn – tác giả và chi tiết từng khóa học.', en: 'Track filtered revenue, platform/author split and per-course earnings.' },
  },
  {
    path: '/admin/commission',
    icon: Percent,
    tile: 'bg-tone-amber-bg text-tone-amber-fg',
    title: { vi: 'Hoa hồng', en: 'Commission' },
    text: { vi: 'Cấu hình tỷ lệ hoa hồng nền tảng áp dụng ngay cho các đơn hàng khóa học mới.', en: 'Configure the active platform commission rate for new course orders.' },
  },
  {
    path: '/admin/payouts',
    icon: Banknote,
    tile: 'bg-primary-soft text-accent-text',
    title: { vi: 'Chi trả tác giả', en: 'Author payouts' },
    text: { vi: 'Theo dõi công nợ, quét VietQR thanh toán và lưu lịch sử chi trả cho tác giả.', en: 'Monitor balances, transfer via VietQR and record author payouts.' },
  },
]

/** Shared latest-request-wins hook for Admin and Moderator overview pages. Keeps current data visible while refreshing. */
export function useDashboardData<T>(fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const latest = useRef(0)

  const load = useCallback(() => {
    const round = ++latest.current
    setLoading(true)
    setError(false)
    fetcher()
      .then(result => {
        if (round !== latest.current) return
        setData(result)
        setError(false)
        setLoading(false)
      })
      .catch(() => {
        if (round !== latest.current) return
        setData(null)
        setError(true)
        setLoading(false)
      })
  }, [fetcher])

  useEffect(() => {
    load()
  }, [load])

  return { data, loading, error, reload: load }
}

export type StatTileItem = {
  key: string
  label: string
  value: number | undefined
  icon: ComponentType<{ className?: string }>
  to?: string
  attention?: boolean
  iconClass?: string
}

/** Shared stat tile for Admin and Moderator overview pages. Equal height in row; number aligned to bottom (`mt-auto`). */
export function DashboardStatTile({
  label,
  value,
  icon: Icon,
  to,
  attention = false,
  initialLoading = false,
  iconClass,
  surface = 'card',
  language,
}: {
  label: string
  value: number | undefined
  icon: ComponentType<{ className?: string }>
  to?: string
  attention?: boolean
  initialLoading?: boolean
  iconClass?: string
  surface?: 'card' | 'inset'
  language: Language
}) {
  const hasAttention = attention && typeof value === 'number' && value > 0
  const formatted = formatCount(value, language)
  const body = (
    <>
      <span className="flex w-full items-start justify-between gap-2.5">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs leading-snug font-medium text-muted-foreground">
          {hasAttention && <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />}
          <span className="wrap-break-word">{label}</span>
        </span>
        <span className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
          hasAttention
            ? 'bg-primary-soft text-accent-text'
            : iconClass ?? 'bg-secondary text-muted-foreground',
        )}>
          <Icon aria-hidden className="size-4 shrink-0" />
        </span>
      </span>
      <span className="mt-auto flex items-end justify-between gap-2 pt-2">
        {initialLoading ? (
          <Skeleton data-slot="stat-skeleton" className="h-8 w-20 rounded-md" />
        ) : (
          <span className={cn(
            'text-2xl font-extrabold tracking-tight tabular-nums',
            hasAttention ? 'text-accent-text' : 'text-foreground',
          )}>
            {formatted}
          </span>
        )}
        {to && (
          <ArrowUpRight
            aria-hidden
            className={cn(
              'size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
              hasAttention ? 'text-accent-text' : 'text-muted-foreground',
            )}
          />
        )}
      </span>
    </>
  )

  const baseClass = cn(
    'group flex h-full flex-col justify-between gap-2 rounded-xl border p-4 text-left transition-all duration-200',
    surface === 'inset' ? 'bg-background/70 dark:bg-background/60' : 'bg-card shadow-2xs dark:shadow-none',
    hasAttention
      ? 'border-primary-soft-border bg-primary-soft/45 dark:bg-primary-soft/30'
      : 'border-border',
  )

  if (to) {
    return (
      <Link
        to={to}
        aria-label={initialLoading ? label : `${label}: ${formatted}`}
        className={cn(
          baseClass,
          touch,
          'outline-none hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring dark:hover:shadow-none',
        )}
      >
        {body}
      </Link>
    )
  }

  return <div className={baseClass}>{body}</div>
}

type RevenueColumnKey = keyof DashboardRevenuePeriod

function GroupPanel({
  title,
  icon: Icon,
  badge,
  action,
  className,
  children,
}: {
  title: string
  icon: ComponentType<{ className?: string }>
  badge?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn('gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text">
            <Icon className="size-4" />
          </span>
          <h3 className="text-sm font-bold tracking-tight text-foreground">{title}</h3>
          {badge && <Badge variant="secondary" className="text-[11px] font-medium text-muted-foreground">{badge}</Badge>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  )
}

export function AdminDashboardPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = (message: string) => managementText(message, language)
  const dt = dashboardText(language)
  const vi = language === 'vi'
  const { data, loading, error, reload } = useDashboardData(dashboard.admin)
  const compact = useIsMobile()

  const initialLoading = loading && data === null && !error
  const showPlaceholder = initialLoading || error

  const userTiles: StatTileItem[] = [
    { key: 'total', label: dt('totalUsers'), value: data?.users?.total, icon: Users, iconClass: 'bg-primary-soft text-accent-text' },
    { key: 'active', label: dt('activeUsers'), value: data?.users?.active, icon: CheckCircle2, iconClass: 'bg-tone-green-bg text-tone-green-fg' },
    { key: 'locked', label: dt('lockedUsers'), value: data?.users?.locked, icon: Lock, iconClass: 'bg-tone-rose-bg text-tone-rose-fg' },
    { key: 'new7d', label: dt('newLast7Days'), value: data?.users?.newLast7Days, icon: UserPlus, iconClass: 'bg-tone-blue-bg text-tone-blue-fg' },
  ]

  const authorTiles: StatTileItem[] = [
    { key: 'approved', label: dt('approvedAuthors'), value: data?.authors?.approved, icon: UserCheck, iconClass: 'bg-tone-green-bg text-tone-green-fg' },
    { key: 'suspended', label: dt('suspendedAuthors'), value: data?.authors?.suspended, icon: Ban, iconClass: 'bg-tone-rose-bg text-tone-rose-fg' },
    {
      key: 'pendingApps',
      label: dt('pendingApplications'),
      value: data?.authors?.pendingApplications,
      icon: Clock,
      to: '/admin/author-applications',
      attention: true,
    },
  ]

  const contentTiles: StatTileItem[] = [
    { key: 'articles', label: dt('articles'), value: data?.content?.articles, icon: FileText, iconClass: 'bg-primary-soft text-accent-text' },
    { key: 'courses', label: dt('courses'), value: data?.content?.courses, icon: GraduationCap, iconClass: 'bg-tone-blue-bg text-tone-blue-fg' },
    { key: 'exercises', label: dt('exerciseSets'), value: data?.content?.exerciseSets, icon: Dumbbell, iconClass: 'bg-tone-purple-bg text-tone-purple-fg' },
    { key: 'interviews', label: dt('interviewQuestions'), value: data?.content?.interviewQuestions, icon: MessageSquareQuote, iconClass: 'bg-tone-amber-bg text-tone-amber-fg' },
    { key: 'forum', label: dt('forumQuestions'), value: data?.content?.forumQuestions, icon: MessagesSquare, iconClass: 'bg-tone-green-bg text-tone-green-fg' },
  ]

  const orderTiles: StatTileItem[] = [
    {
      key: 'awaiting',
      label: dt('awaitingConfirmation'),
      value: data?.orders?.awaitingConfirmation,
      icon: ClipboardCheck,
      // ALL: the count includes reported EXPIRED orders, which the page's default PENDING filter hides.
      to: '/admin/orders?status=ALL&transferReported=true',
      attention: true,
    },
    {
      key: 'reconcile',
      label: dt('needsReconciliation'),
      value: data?.orders?.needsReconciliation,
      icon: AlertTriangle,
      to: '/admin/orders?status=ALL&needsReconciliation=true',
      attention: true,
    },
  ]

  const filterVisible = (items: StatTileItem[]) =>
    showPlaceholder ? items : items.filter(item => typeof item.value === 'number')

  const visibleUsers = filterVisible(userTiles)
  const visibleAuthors = filterVisible(authorTiles)
  const visibleContent = filterVisible(contentTiles)
  const visibleOrders = filterVisible(orderTiles)

  const revenueColumns: { key: RevenueColumnKey; label: string; isMoney: boolean }[] = [
    { key: 'paidOrders', label: dt('paidOrders'), isMoney: false },
    { key: 'grossAmount', label: dt('grossAmount'), isMoney: true },
    { key: 'platformAmount', label: dt('platformAmount'), isMoney: true },
    { key: 'authorAmount', label: dt('authorAmount'), isMoney: true },
  ]

  const rawPeriods: { key: 'allTime' | 'last30Days'; label: string; period?: DashboardRevenuePeriod }[] = [
    { key: 'allTime', label: dt('allTime'), period: data?.revenue?.allTime },
    { key: 'last30Days', label: dt('last30Days'), period: data?.revenue?.last30Days },
  ]

  const visiblePeriods = showPlaceholder
    ? rawPeriods
    : rawPeriods.filter(p => p.period && revenueColumns.some(col => typeof p.period?.[col.key] === 'number'))

  const visibleRevenueCols = showPlaceholder
    ? revenueColumns
    : revenueColumns.filter(col => visiblePeriods.some(p => typeof p.period?.[col.key] === 'number'))

  const showRevenueCard = visiblePeriods.length > 0 && visibleRevenueCols.length > 0
  const showOrdersRevenueGroup = visibleOrders.length > 0 || showRevenueCard

  // Breakdown (Task 2b): drawn from the same response; a split needs every one of its parts.
  const showContentChart = !showPlaceholder && contentTiles.some(tile => typeof tile.value === 'number')
  const allNumbers = (rows: { value: number | undefined }[]) => rows.every(row => typeof row.value === 'number')
  const usersRows = [
    { key: 'active', label: dt('activeUsers'), value: data?.users?.active },
    { key: 'locked', label: dt('lockedUsers'), value: data?.users?.locked },
  ]
  const authorsRows = [
    { key: 'approved', label: dt('approvedShort'), value: data?.authors?.approved },
    { key: 'suspended', label: dt('suspendedShort'), value: data?.authors?.suspended },
    { key: 'pending', label: dt('pendingShort'), value: data?.authors?.pendingApplications },
  ]
  const usersSplit = !showPlaceholder && allNumbers(usersRows) ? usersRows : null
  const authorsSplit = !showPlaceholder && allNumbers(authorsRows) ? authorsRows : null
  const showAccounts = Boolean(usersSplit || authorsSplit)
  const gross30 = data?.revenue?.last30Days?.grossAmount
  const grossAll = data?.revenue?.allTime?.grossAmount
  const showMeter = !showPlaceholder && typeof gross30 === 'number' && typeof grossAll === 'number' && grossAll > 0

  const attentionCount = !showPlaceholder
    ? [data?.authors?.pendingApplications, data?.orders?.awaitingConfirmation, data?.orders?.needsReconciliation]
        .filter((v): v is number => typeof v === 'number')
        .reduce((sum, v) => sum + v, 0)
    : null

  const renderCell = (period: DashboardRevenuePeriod | undefined, col: { key: RevenueColumnKey; isMoney: boolean }) => {
    if (initialLoading) return <Skeleton data-slot="stat-skeleton" className="ml-auto h-6 w-24 rounded-md" />
    const raw = period?.[col.key]
    // "—" means a failed load; a field the response leaves out stays blank (table cells cannot be hidden).
    if (!showPlaceholder && typeof raw !== 'number') return null
    return col.isMoney ? formatMoney(raw, language) : formatCount(raw, language)
  }

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      {/* Full-bleed Executive Admin Command Header */}
      <header className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-4 px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-text">
              <ShieldCheck className="size-3.5" aria-hidden />
              {t('TechVerse administration')}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {t('Chào mừng trở lại!')}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {vi
                ? 'Theo dõi toàn cảnh người dùng, tác giả, nội dung xuất bản, đơn hàng và dòng tiền nền tảng theo thời gian thực.'
                : 'Monitor users, authors, published content, pending orders and platform revenue in one unified console.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {attentionCount !== null && (
              <Badge
                tone={attentionCount > 0 ? 'amber' : 'green'}
                className="h-9 rounded-full px-3.5 text-xs font-semibold"
              >
                {attentionCount > 0
                  ? (vi ? `${formatCount(attentionCount, language)} mục cần xử lý` : `${formatCount(attentionCount, language)} items need action`)
                  : (vi ? 'Không có mục tồn đọng' : 'All queues clear')}
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={reload}
              className={cn('h-9 rounded-full px-4 font-semibold', touch)}
            >
              <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin')} />
              {dt('refresh')}
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Section 1: Overview Metrics (Structured 12-col Executive Bento) */}
        <section aria-labelledby="admin-overview" className="flex flex-col gap-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
            <h2 id="admin-overview" className="text-lg font-bold tracking-tight text-foreground">
              {dt('overview')}
            </h2>
          </div>

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-3.5 text-sm text-danger"
            >
              <span>{dt('loadError')}</span>
              <Button type="button" variant="outline" size="sm" onClick={reload} className={cn('rounded-full', touch)}>
                <RefreshCw aria-hidden className="size-4" />
                {dt('retry')}
              </Button>
            </div>
          )}

          {/* Row 1: Users (left 7 cols) + Authors (right 5 cols) */}
          {(visibleUsers.length > 0 || visibleAuthors.length > 0) && (
            <div className="grid gap-5 lg:grid-cols-12">
              {visibleUsers.length > 0 && (
                <GroupPanel
                  title={dt('groupUsers')}
                  icon={Users}
                  className={visibleAuthors.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}
                >
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                    {visibleUsers.map(tile => (
                      <DashboardStatTile
                        key={tile.key}
                        label={tile.label}
                        value={tile.value}
                        icon={tile.icon}
                        iconClass={tile.iconClass}
                        to={tile.to}
                        attention={tile.attention}
                        initialLoading={initialLoading}
                        surface="inset"
                        language={language}
                      />
                    ))}
                  </div>
                </GroupPanel>
              )}

              {visibleAuthors.length > 0 && (
                <GroupPanel
                  title={dt('groupAuthors')}
                  icon={UserCheck}
                  className={visibleUsers.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'}
                >
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
                    {visibleAuthors.map(tile => (
                      <DashboardStatTile
                        key={tile.key}
                        label={tile.label}
                        value={tile.value}
                        icon={tile.icon}
                        iconClass={tile.iconClass}
                        to={tile.to}
                        attention={tile.attention}
                        initialLoading={initialLoading}
                        surface="inset"
                        language={language}
                      />
                    ))}
                  </div>
                </GroupPanel>
              )}
            </div>
          )}

          {/* Row 2: Orders & Revenue (Financial Command Panel) */}
          {showOrdersRevenueGroup && (
            <GroupPanel
              title={dt('groupOrdersRevenue')}
              icon={Wallet}
              action={
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <Link to="/admin/revenue" className="inline-flex items-center gap-1 text-accent-text hover:underline">
                    {vi ? 'Chi tiết doanh thu' : 'Revenue report'}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              }
            >
              <div className="grid gap-5 lg:grid-cols-12">
                {visibleOrders.length > 0 && (
                  <div className={cn(
                    'grid grid-cols-2 gap-3 lg:grid-cols-1',
                    showRevenueCard ? 'lg:col-span-4' : 'lg:col-span-12 lg:grid-cols-2',
                  )}>
                    {visibleOrders.map(tile => (
                      <DashboardStatTile
                        key={tile.key}
                        label={tile.label}
                        value={tile.value}
                        icon={tile.icon}
                        iconClass={tile.iconClass}
                        to={tile.to}
                        attention={tile.attention}
                        initialLoading={initialLoading}
                        surface="inset"
                        language={language}
                      />
                    ))}
                  </div>
                )}

                {showRevenueCard && (
                  <div className={cn(
                    'flex flex-col gap-3 rounded-xl border border-border bg-background/70 p-4 sm:p-5 dark:bg-background/60',
                    visibleOrders.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12',
                  )}>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
                        <TrendingUp className="size-4 text-accent-text" aria-hidden />
                        {dt('revenue')}
                      </h4>
                      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">VND</span>
                    </div>

                    {compact ? (
                      <div className="flex flex-col divide-y divide-border">
                        {visiblePeriods.map(p => {
                          const periodCols = showPlaceholder
                            ? visibleRevenueCols
                            : visibleRevenueCols.filter(col => typeof p.period?.[col.key] === 'number')
                          return (
                            <div key={p.key} className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0">
                              <span className="text-xs font-bold tracking-[.05em] text-accent-text uppercase">
                                {p.label}
                              </span>
                              <dl className="flex flex-col gap-2 text-sm">
                                {periodCols.map(col => (
                                  <div key={col.key} className="flex flex-wrap items-baseline justify-between gap-2">
                                    <dt className="text-xs text-muted-foreground">{col.label}</dt>
                                    <dd className="font-semibold text-foreground tabular-nums break-all">
                                      {renderCell(p.period, col)}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-border text-left text-[11px] font-semibold tracking-[.05em] text-muted-foreground uppercase">
                              <th scope="col" className="pb-3 pr-4">
                                <span className="sr-only">{dt('revenue')}</span>
                              </th>
                              {visibleRevenueCols.map(col => (
                                <th key={col.key} scope="col" className="px-3 pb-3 text-right last:pr-0">
                                  {col.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/70">
                            {visiblePeriods.map(p => (
                              <tr key={p.key} className="transition-colors hover:bg-card/70">
                                <th scope="row" className="py-3.5 pr-4 text-left font-semibold text-foreground">
                                  {p.label}
                                </th>
                                {visibleRevenueCols.map(col => (
                                  <td
                                    key={col.key}
                                    className={cn(
                                      'px-3 py-3.5 text-right font-bold whitespace-nowrap tabular-nums last:pr-0',
                                      col.key === 'grossAmount' ? 'text-accent-text' : 'text-foreground',
                                    )}
                                  >
                                    {renderCell(p.period, col)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </GroupPanel>
          )}

          {/* Row 3: Published Content Strip */}
          {visibleContent.length > 0 && (
            <GroupPanel title={dt('groupContent')} icon={Layers}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {visibleContent.map(tile => (
                  <DashboardStatTile
                    key={tile.key}
                    label={tile.label}
                    value={tile.value}
                    icon={tile.icon}
                    iconClass={tile.iconClass}
                    to={tile.to}
                    attention={tile.attention}
                    initialLoading={initialLoading}
                    surface="inset"
                    language={language}
                  />
                ))}
              </div>
            </GroupPanel>
          )}
        </section>

        {/* Section 2: Visual Breakdown Analytics */}
        {!error && (initialLoading || showContentChart || showAccounts || showMeter) && (
          <section aria-labelledby="admin-breakdown" className="flex flex-col gap-5">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
              <h2 id="admin-breakdown" className="text-lg font-bold tracking-tight text-foreground">
                {dt('breakdown')}
              </h2>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              {(initialLoading || showContentChart) && (
                <ChartCard
                  title={dt('contentByType')}
                  hint={dt('contentByTypeHint')}
                  loading={initialLoading}
                  className={showAccounts || showMeter || initialLoading ? 'lg:col-span-7' : 'lg:col-span-12'}
                >
                  <RankedBars title={dt('contentByType')} rows={contentTiles} language={language} noData={dt('noData')} />
                </ChartCard>
              )}

              {(initialLoading || showAccounts || showMeter) && (
                <div className={cn(
                  'flex flex-col gap-5',
                  initialLoading || showContentChart ? 'lg:col-span-5' : 'lg:col-span-12',
                )}>
                  {(initialLoading || showAccounts) && (
                    <ChartCard title={dt('accounts')} loading={initialLoading}>
                      <div className="flex flex-col gap-5">
                        {usersSplit && <SplitBar title={dt('groupUsers')} rows={usersSplit} language={language} noData={dt('noData')} />}
                        {authorsSplit && <SplitBar title={dt('groupAuthors')} rows={authorsSplit} language={language} noData={dt('noData')} />}
                      </div>
                    </ChartCard>
                  )}
                  {(initialLoading || showMeter) && (
                    <ChartCard title={dt('revenue30')} hint={dt('revenue30Hint')} loading={initialLoading}>
                      {showMeter && <Meter title={dt('revenue30')} part={gross30!} whole={grossAll!} format={n => formatMoney(n, language)} language={language} />}
                    </ChartCard>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Section 3: Quick Admin Areas */}
        <section aria-labelledby="admin-shortcuts" className="flex flex-col gap-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
            <h2 id="admin-shortcuts" className="text-lg font-bold tracking-tight text-foreground">
              {vi ? 'Khu vực quản trị' : 'Admin areas'}
            </h2>
          </div>
          <ul data-slot="admin-shortcuts" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {shortcuts.map(({ path, icon: Icon, tile, title, text }) => (
              <li key={path} className="flex">
                <Link
                  to={path}
                  className="group flex w-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xs outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring dark:shadow-none"
                >
                  <span className={cn('flex size-11 items-center justify-center rounded-xl', tile)}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-sm font-bold text-foreground transition-colors group-hover:text-accent-text">{title[language]}</span>
                    <span className="text-xs leading-relaxed text-muted-foreground">{text[language]}</span>
                  </span>
                  <span aria-hidden className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-accent-text">
                    {vi ? 'Mở khu vực' : 'Open'}
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
