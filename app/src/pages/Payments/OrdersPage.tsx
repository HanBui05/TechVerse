import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Receipt, RefreshCw } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import type { BadgeTone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { Pagination } from '../../components/Pagination'
import { courseErrorText, orderText } from '../../data/courseI18n'
import { orders, vnd } from '../../services/courseService'
import { formatDate } from '../Author/AuthorBlogsPage'
import { touch } from '../Courses/courseParts'
import type { Page } from '../../types/articles'
import type { CourseOrder, OrderStatus } from '../../types/courses'
import type { Language } from '../../types/preferences'

/** Wireframe section 0: PENDING amber, PAID green, EXPIRED slate, FAILED/CANCELLED rose. */
export const ORDER_TONE: Record<OrderStatus, BadgeTone> = { PENDING: 'amber', PAID: 'green', EXPIRED: 'slate', FAILED: 'rose', CANCELLED: 'rose' }
/** A pending payOS order waits for the buyer, not for an admin (wireframe 8-1). */
export const statusKey = (order: CourseOrder) => order.status === 'PENDING' && order.provider === 'PAYOS' ? 'PENDING_PAYOS' as const : order.status

/** “My orders” (wireframe 2b-3): newest first from the backend; each row opens the order, PAID rows also go straight to the course. */
export function OrdersPage({ language = 'vi' }: { language?: Language }) {
  const t = orderText(language)
  const [params, setParams] = useSearchParams()
  const raw = Number(params.get('page'))
  const page = Number.isInteger(raw) && raw > 0 ? raw : 0
  const [data, setData] = useState<Page<CourseOrder> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const latest = useRef(0)

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true); setError('')
    try {
      const result = await orders.mine(page)
      if (id === latest.current) setData(result)
    } catch (e) {
      if (id === latest.current) { setData(null); setError(courseErrorText(e, language, t('loadError'))) }
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [page, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
    <section className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-text">
            <Receipt className="size-3.5" aria-hidden />{t('kicker')}
          </span>
          <Button asChild variant="outline" size="sm" className={cn('rounded-full bg-card/85 px-4', touch)}>
            <Link to="/courses"><ChevronLeft aria-hidden />{t('allCourses')}</Link>
          </Button>
        </div>
        <header className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="hidden size-12 shrink-0 items-center justify-center rounded-2xl border border-primary-soft-border bg-primary-soft text-accent-text sm:flex">
            <Receipt className="size-6" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {t('myOrders')} {data && <span className="text-base font-medium text-muted-foreground">({t('count', { n: data.totalElements })})</span>}
          </h1>
        </header>
      </div>
    </section>

    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {error
        ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => void load()}><RefreshCw aria-hidden />{t('retry')}</Button></div>
        : loading && !data
          ? <ul role="status" aria-label={t('loading')} className="flex flex-col gap-3">{Array.from({ length: 4 }, (_, i) => <li key={i}><Skeleton className="h-24 rounded-2xl" /></li>)}</ul>
          : data && !data.content.length
            ? <EmptyState icon={Receipt} title={t('empty')} description={t('emptyText')} action={<Button asChild className={cn('rounded-full px-5', touch)}><Link to="/courses">{t('explore')}</Link></Button>} />
            : data && <ul aria-busy={loading} className="flex flex-col gap-3.5">{data.content.map(item => <li key={item.orderCode} className={cn('flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs transition-colors hover:border-primary/40 max-sm:flex-col max-sm:items-stretch dark:shadow-none', item.status === 'PENDING' && 'border-l-4 border-l-tone-amber-fg')}>
                <div className="flex min-w-0 flex-col gap-2">
                  <h2 className="text-base font-bold leading-snug [overflow-wrap:anywhere]"><Link to={`/me/orders/${item.orderCode}`} className={cn('inline-flex items-center transition-colors hover:text-accent-text focus-visible:outline-2 focus-visible:outline-ring', touch)}><span className="tabular-nums">{item.orderCode}</span> · {item.courseTitle}</Link></h2>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge tone={ORDER_TONE[item.status]} className="font-semibold">{t(statusKey(item))}</Badge>
                    {item.transferReportedAt && <Badge tone="sky">{t('reportedBadge')}</Badge>}
                    <span className="font-bold tabular-nums text-foreground">{vnd(item.amount, language)}</span>
                    <span>{t('created', { when: formatDate(item.createdAt, language) })}{item.status !== 'PAID' && ` · ${t('expires', { when: formatDate(item.expiresAt, language) })}`}</span>
                  </p>
                </div>
                {item.status === 'PAID'
                  ? <Button asChild size="sm" className={cn('rounded-full px-5 max-sm:w-full', touch)}><Link to={`/courses/${item.courseId}`}>{t('learn')}</Link></Button>
                  : <Button asChild variant="outline" size="sm" className={cn('rounded-full px-4 max-sm:w-full', touch)}><Link to={`/me/orders/${item.orderCode}`}>{statusKey(item) === 'PENDING_PAYOS' ? <>{t('pay')}<ChevronRight aria-hidden /></> : t('viewOrder')}</Link></Button>}
              </li>)}</ul>}

      {data && !error && <Pagination language={language} page={page} totalPages={data.totalPages} loading={loading} onPageChange={next => setParams(next > 0 ? { page: String(next) } : {})} />}
    </div>
  </main>
}
