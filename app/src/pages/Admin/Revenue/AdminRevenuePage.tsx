import { RefreshButton } from '@/components/RefreshButton'
import { useSearchParams, Link } from 'react-router-dom'
import type { ComponentType } from 'react'
import { ArrowUpRight, CheckCircle2, ChevronRight, Clock, Layers, Percent, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { cn } from 'cn'
import { kpiNumber } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../../components/EmptyState'
import { Pagination } from '../../../components/Pagination'
import { payAdminText } from '../../../data/courseI18n'
import { adminRevenue, vnd } from '../../../services/courseService'
import { touch } from '../../Courses/courseParts'
import { DateField, ISO_DAY, RetryAlert, fieldLabel, useLoad } from '../../Author/Revenue/AuthorRevenuePage'
import { adminFinanceLinks, AdminHeader } from '../AdminHeader'
import type { Language } from '../../../types/preferences'

const KPI_META: Record<'paidOrders' | 'totalIn' | 'platformFee' | 'authorShare', { icon: ComponentType<{ className?: string }>; tile: string; accent?: boolean }> = {
  paidOrders: { icon: Receipt, tile: 'bg-tone-blue-bg text-tone-blue-fg' },
  totalIn: { icon: TrendingUp, tile: 'bg-primary-soft text-accent-text', accent: true },
  platformFee: { icon: Percent, tile: 'bg-tone-amber-bg text-tone-amber-fg' },
  authorShare: { icon: Wallet, tile: 'bg-tone-green-bg text-tone-green-fg' },
}

const LEDGER_META: Record<'earnedTile' | 'spentTile' | 'owedTile', { icon: ComponentType<{ className?: string }>; tile: string }> = {
  earnedTile: { icon: Layers, tile: 'bg-tone-blue-bg text-tone-blue-fg' },
  spentTile: { icon: CheckCircle2, tile: 'bg-tone-green-bg text-tone-green-fg' },
  owedTile: { icon: Clock, tile: 'bg-primary-soft text-accent-text' },
}

/** Admin marketplace revenue: clean financial dashboard layout matching AdminDashboardPage. */
export function AdminRevenuePage({ language = 'vi' }: { language?: Language }) {
  const t = payAdminText(language)
  const vi = language === 'vi'
  const [params, setParams] = useSearchParams()
  const raw = Number(params.get('page'))
  const page = Number.isInteger(raw) && raw > 0 ? raw : 0
  const day = (name: string) => { const v = params.get(name) ?? ''; return ISO_DAY.test(v) ? v : '' }
  const from = day('from')
  const to = day('to')
  const rangeInvalid = Boolean(from && to && from > to)
  const filtered = Boolean(from || to)
  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    next.delete('page')
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }
  const rev = useLoad(rangeInvalid ? null : () => adminRevenue(page, { from, to }), `${from}|${to}|${page}`, language, t('adminRevenueLoadError'))
  const money = (n: number) => vnd(n, language)
  const data = rev.data

  const tile = (key: keyof typeof KPI_META, value: string) => {
    const { icon: Icon, tile: tileClass, accent } = KPI_META[key]
    return (
      <div
        key={key}
        className={cn(
          '@container relative flex flex-col gap-2 rounded-2xl border bg-card p-5 shadow-2xs dark:shadow-none',
          accent ? 'border-primary-soft-border bg-primary-soft/20' : 'border-border',
        )}
      >
        {/* Icon in the corner beside the label: the number gets the full tile width and stays on one line. */}
        <dt className={cn(fieldLabel, 'min-h-9 pr-11')}>{t(key)}</dt>
        <dd className={cn('m-0', kpiNumber, accent ? 'text-accent-text' : 'text-foreground')}>
          {value}
        </dd>
        <span aria-hidden className={cn('absolute top-5 right-5 flex size-9 items-center justify-center rounded-xl', tileClass)}>
          <Icon className="size-4" />
        </span>
      </div>
    )
  }

  const maxCourseGross = Math.max(1, ...(data?.courses.content.map(c => c.grossAmount) ?? [1]))

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={t('kicker')}
        icon={TrendingUp}
        title={t('adminRevenueTitle')}
        description={vi ? 'Theo dõi doanh thu theo khoảng thời gian, công nợ toàn thời gian với tác giả và hiệu quả từng khóa học.' : 'Track revenue by date range, all-time author payout ledger and per-course performance.'}
        links={adminFinanceLinks(language)}
        activePath="/admin/revenue"
        language={language}
        actions={
          <div className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-border bg-card/90 p-2.5 shadow-2xs dark:shadow-none">
            <DateField label={t('fromDate')} value={from} onChange={v => update({ from: v })} language={language} t={t} />
            <DateField label={t('toDate')} value={to} onChange={v => update({ to: v })} language={language} t={t} invalid={rangeInvalid} />
            {filtered && (
              <Button type="button" variant="ghost" size="sm" className={cn('rounded-lg', touch)} onClick={() => update({ from: '', to: '' })}>
                {t('clearFilters')}
              </Button>
            )}
            <RefreshButton language={language} loading={rev.loading} onClick={() => void rev.reload()} />
          </div>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-7 sm:px-6 lg:px-8">
        {rangeInvalid && (
          <p className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm font-medium text-danger">
            {t('rangeInvalid')}
          </p>
        )}

        {rev.error ? (
          <RetryAlert message={rev.error} t={t} onRetry={() => void rev.reload()} />
        ) : rev.loading ? (
          <div role="status" aria-label={t('adminRevenueLoading')} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
        ) : data && (
          <>
            {/* Filtered Period KPIs */}
            <section aria-label={t('filteredHeading')} className="flex flex-col gap-3.5" aria-busy={rev.loading}>
              <div className="flex items-center gap-2.5">
                <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
                <h2 className="text-sm font-bold tracking-tight text-foreground">{t('filteredHeading')}</h2>
              </div>
              <dl className="m-0 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {tile('paidOrders', String(data.totals.itemCount))}
                {tile('totalIn', money(data.totals.grossAmount))}
                {tile('platformFee', money(data.totals.platformAmount))}
                {tile('authorShare', money(data.totals.authorAmount))}
              </dl>
            </section>

            {/* All-Time Ledger Strip (Links directly to Author Payouts) */}
            <section aria-label={t('allTimeHeading')} className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
                  <h2 className="text-sm font-bold tracking-tight text-foreground">{t('allTimeHeading')}</h2>
                </div>
                <Button asChild variant="outline" size="sm" className={cn('h-8 rounded-full px-3.5 text-xs font-semibold', touch)}>
                  <Link to="/admin/payouts">
                    {t('goPayouts')}
                    <ChevronRight aria-hidden className="size-3.5" />
                  </Link>
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {([['earnedTile', data.ledger.earnedAmount], ['spentTile', data.ledger.paidOutAmount], ['owedTile', data.ledger.owedAmount]] as const).map(([key, value]) => {
                  const { icon: Icon, tile: tileClass } = LEDGER_META[key]
                  const owedHighlight = key === 'owedTile' && value > 0
                  return (
                    <Link
                      key={key}
                      to="/admin/payouts"
                      className={cn(
                        'group @container flex flex-col gap-2 rounded-2xl border bg-card p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-ring dark:shadow-none',
                        owedHighlight ? 'border-primary-soft-border bg-primary-soft/25' : 'border-border',
                        touch,
                      )}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className={fieldLabel}>{t(key)}</span>
                        <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', tileClass)}>
                          <Icon className="size-4" />
                        </span>
                      </span>
                      <span className="flex items-end justify-between gap-2">
                        <span className={cn(kpiNumber, owedHighlight ? 'text-accent-text' : 'text-foreground')}>
                          {money(value)}
                        </span>
                        <ArrowUpRight aria-hidden className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-text" />
                      </span>
                    </Link>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground">{t('allTimeNote')}</p>
            </section>

            {/* Per-Course Revenue Breakdown */}
            {data.courses.content.length === 0 ? (
              <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
                <EmptyState
                  icon={Wallet}
                  title={filtered ? t('filterEmpty') : t('revenueEmpty')}
                  description={filtered ? undefined : t('revenueEmptyText')}
                />
              </Card>
            ) : (
              <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
                <div className="flex items-center justify-between gap-3 border-b border-border/80 px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
                    <h2 className="text-base font-bold tracking-tight text-foreground">
                      {vi ? 'Doanh thu theo khóa học' : 'Revenue by course'}
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">VND</span>
                </div>

                <ul aria-busy={rev.loading} className="m-0 flex list-none flex-col divide-y divide-border/70 p-0">
                  {data.courses.content.map(row => {
                    const barPct = Math.max(4, Math.round((row.grossAmount / maxCourseGross) * 100))
                    return (
                      <li key={row.courseId} className="flex flex-col gap-2.5 px-6 py-4 transition-colors hover:bg-muted/35">
                        <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <span className="font-bold text-foreground [overflow-wrap:anywhere]">
                            {row.courseTitle}
                            <span className="font-normal text-muted-foreground"> · {row.authorName}</span>
                          </span>
                          <Badge tone="slate" className="text-xs font-semibold tabular-nums">
                            {t('salesCount', { n: row.itemCount })}
                          </Badge>
                        </p>
                        <div aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div className="h-full rounded-full bg-primary/85 transition-all duration-300" style={{ width: `${barPct}%` }} />
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {t('adminCourseLine', {
                            gross: money(row.grossAmount),
                            platform: money(row.platformAmount),
                            author: money(row.authorAmount),
                          })}
                        </p>
                      </li>
                    )
                  })}
                </ul>

                <div className="border-t border-border/80 px-6 py-4">
                  <Pagination
                    language={language}
                    page={page}
                    totalPages={data.courses.totalPages}
                    loading={rev.loading}
                    onPageChange={next => setParams(prev => {
                      const p = new URLSearchParams(prev)
                      if (next > 0) p.set('page', String(next))
                      else p.delete('page')
                      return p
                    })}
                  />
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  )
}
