import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, CheckCircle2, CreditCard, Loader2, Receipt, RefreshCw, Search, SlidersHorizontal, TriangleAlert, X } from 'lucide-react'
import { cn } from 'cn'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../../components/EmptyState'
import { courseErrorText, payAdminText } from '../../../data/courseI18n'
import { ADMIN_ORDER_SIZE, adminOrders, amountText, vnd } from '../../../services/courseService'
import { ApiError } from '../../../services/api/client'
import { formatDate } from '../../Author/AuthorBlogsPage'
import { touch } from '../../Courses/courseParts'
import { ORDER_TONE } from '../../Payments/OrdersPage'
import { adminFinanceLinks, AdminHeader } from '../AdminHeader'
import { AdminPagination } from '../AdminPagination'
import type { Page } from '../../../types/articles'
import type { AdminOrder, OrderStatus } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

const STATUSES: OrderStatus[] = ['PENDING', 'PAID', 'EXPIRED']
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
const alertBox = 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger'
type T = ReturnType<typeof payAdminText>

/** Admin orders (wireframe 4c-1/4c-2): filters live in the URL; every success reloads the list from the server, nothing is patched locally. */
export function AdminOrdersPage({ language = 'vi' }: { language?: Language }) {
  const t = payAdminText(language)
  const vi = language === 'vi'
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status') ?? ''
  const status = statusParam === 'ALL' ? '' : (STATUSES as string[]).includes(statusParam) ? statusParam as OrderStatus : 'PENDING'
  const code = params.get('code') ?? ''
  const reported = params.get('transferReported') === 'true'
  const reconcile = params.get('needsReconciliation') === 'true'
  const raw = Number(params.get('page'))
  const page = Number.isInteger(raw) && raw > 0 ? raw : 0
  const [codeInput, setCodeInput] = useState(code)
  const [data, setData] = useState<Page<AdminOrder> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  // Order returned by a payOS check: keeps the dialog open when the order leaves the filtered list (e.g. PENDING → PAID).
  const [held, setHeld] = useState<AdminOrder | null>(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    setError('')
    try {
      const result = await adminOrders.list({
        status: status || undefined,
        code: code || undefined,
        transferReported: reported || undefined,
        needsReconciliation: reconcile || undefined,
        page,
      })
      if (id === latest.current) setData(result)
    } catch (e) {
      if (id === latest.current) {
        setData(null)
        setError(courseErrorText(e, language, t('loadError')))
      }
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [page, status, code, reported, reconcile, language]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load() }, [load])
  useEffect(() => { setCodeInput(code) }, [code])

  const change = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key)
      else next.set(key, value)
    }
    next.delete('page')
    setParams(next)
  }
  const search = (e: FormEvent) => { e.preventDefault(); change({ code: codeInput.trim() || null }) }
  const order = data?.content.find(item => item.orderCode === selected) ?? (held?.orderCode === selected ? held : null)

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={t('kicker')}
        icon={Receipt}
        title={t('ordersTitle')}
        titleExtra={data && (
          <span className="text-base font-medium text-muted-foreground tabular-nums">
            ({t('count', { n: data.totalElements })})
          </span>
        )}
        description={vi ? 'Đối chiếu sao kê chuyển khoản, kiểm tra trạng thái đơn payOS và xử lý các khoản thanh toán trùng.' : 'Verify manual bank transfers, sync payOS order status and resolve duplicate payment flags.'}
        links={adminFinanceLinks(language)}
        activePath="/admin/orders"
        language={language}
        actions={
          <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void load()} className={cn('h-9 rounded-full px-4 font-semibold', touch)}>
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {vi ? 'Làm mới' : 'Refresh'}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Filter Card */}
        <section aria-label={t('filters')} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {t('filters')}
            </span>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {([['f-reported', 'transferReported', reported, 'reportedFilter'], ['f-recon', 'needsReconciliation', reconcile, 'reconFilter']] as const).map(([id, key, checked, label]) => (
                <div key={id} className="flex items-center gap-2 pointer-coarse:min-h-11">
                  <Checkbox id={id} checked={checked} onCheckedChange={value => change({ [key]: value === true ? 'true' : null })} />
                  <Label htmlFor={id} className="cursor-pointer text-sm font-medium">{t(label)}</Label>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={search} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_15rem] [&_[data-slot=native-select-wrapper]]:w-full">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-code" className={fieldLabel}>{t('code')}</Label>
              <div className="flex gap-2">
                <Input
                  id="f-code"
                  className="h-9 rounded-lg bg-background/70 pointer-coarse:min-h-11"
                  value={codeInput}
                  placeholder={t('codePlaceholder')}
                  onChange={e => setCodeInput(e.target.value)}
                />
                {codeInput && (
                  <Button type="button" variant="ghost" size="icon" className={cn('h-9 w-9 shrink-0 rounded-lg', touch)} aria-label={t('clearCode')} onClick={() => change({ code: null })}>
                    <X />
                  </Button>
                )}
                <Button type="submit" variant="outline" size="icon" className={cn('h-9 w-9 shrink-0 rounded-lg', touch)} aria-label={t('applyCode')}>
                  <Search />
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-status" className={fieldLabel}>{t('status')}</Label>
              <NativeSelect
                id="f-status"
                className="h-9 rounded-lg bg-background/70 pointer-coarse:min-h-11"
                value={status || 'ALL'}
                onChange={e => change({ status: e.target.value === 'PENDING' ? null : e.target.value })}
              >
                <NativeSelectOption value="ALL">{t('all')}</NativeSelectOption>
                {STATUSES.map(value => <NativeSelectOption key={value} value={value}>{t(value)}</NativeSelectOption>)}
              </NativeSelect>
            </div>
          </form>
        </section>

        {notice && (
          <p role="status" className="inline-flex items-center gap-2 rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm font-medium text-tone-green-fg">
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            {notice}
          </p>
        )}

        {error ? (
          <div role="alert" className={alertBox}>
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" className={cn('rounded-full', touch)} onClick={() => void load()}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        ) : loading && !data ? (
          <div role="status" aria-label={t('loading')} className="flex flex-col gap-3">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
          </div>
        ) : data && !data.content.length ? (
          <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
            <EmptyState
              icon={Receipt}
              title={t('empty')}
              action={<Button className={cn('rounded-full', touch)} onClick={() => setParams({})}>{t('clearFilters')}</Button>}
            />
          </Card>
        ) : data && (
          <ul aria-busy={loading} className={cn('m-0 flex list-none flex-col gap-3 p-0 transition-opacity', loading && 'opacity-60')}>
            {data.content.map(item => {
              const open = item.status === 'PENDING' || item.status === 'EXPIRED'
              // Every PAID order opens the modal: a second real transfer must be recordable even before (or after closing) the duplicate flag.
              const review = item.status === 'PAID'
              const payos = item.provider === 'PAYOS'
              return (
                <li
                  key={item.orderCode}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-primary/35 sm:p-5 max-sm:flex-col max-sm:items-stretch dark:shadow-none',
                    item.needsReconciliation
                      ? 'border-l-4 border-l-tone-rose-fg'
                      : open && item.transferReportedAt && 'border-l-4 border-l-tone-amber-fg',
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <h2 className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-base leading-snug font-bold text-foreground [overflow-wrap:anywhere]">
                      <span className="font-mono text-sm font-bold text-accent-text tabular-nums">{item.orderCode}</span>
                      <span aria-hidden className="text-muted-foreground">·</span>
                      <span>{item.courseTitle}</span>
                      <span className="font-extrabold text-foreground tabular-nums">{vnd(item.amount, language)}</span>
                    </h2>
                    <p className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      <span className="font-medium text-foreground/85">{item.buyerName}</span>
                      <span>·</span>
                      <span>{item.buyerEmail}</span>
                      <span>·</span>
                      <CalendarDays aria-hidden className="size-3.5 shrink-0" />
                      <span>
                        {t('created', { when: formatDate(item.createdAt, language) })}
                        {open && ` · ${t('expires', { when: formatDate(item.expiresAt, language) })}`}
                        {item.paidAt && ` · ${t('paidOn', { when: formatDate(item.paidAt, language, true) })}`}
                      </span>
                    </p>
                    <p className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <Badge tone={ORDER_TONE[item.status]}>{t(item.status)}</Badge>
                      <SourceBadge order={item} t={t} />
                      {item.transferReportedAt && (
                        <Badge tone="sky" title={t('reportedHint')}>
                          {t('reportedAt', { time: formatDate(item.transferReportedAt, language, true) })}
                        </Badge>
                      )}
                      {item.needsReconciliation && (
                        <Badge tone="rose">
                          <TriangleAlert aria-hidden />
                          {t('duplicate')}
                        </Badge>
                      )}
                      {!item.needsReconciliation && item.reconciledAt && <Badge tone="slate">{t('reconciled')}</Badge>}
                    </p>
                    <Received order={item} t={t} language={language} />
                  </div>
                  {(open || review) && (
                    <Button
                      variant={open && !payos ? 'default' : 'outline'}
                      className={cn('shrink-0 rounded-xl max-sm:w-full', touch)}
                      onClick={() => setSelected(item.orderCode)}
                    >
                      {payos ? t('viewCheck') : open ? t('confirmBtn') : t('viewBtn')}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {data && !error && (
          <AdminPagination
            language={language}
            page={page}
            size={ADMIN_ORDER_SIZE}
            total={data.totalElements}
            loading={loading}
            onPageChange={next => {
              const p = new URLSearchParams(params)
              if (next > 0) p.set('page', String(next))
              else p.delete('page')
              setParams(p)
            }}
          />
        )}
      </div>

      {/* Centered Frosted-Backdrop Order Review Modal */}
      <Dialog open={order !== null} onOpenChange={next => { if (!next) { setSelected(null); setHeld(null) } }}>
        <DialogContent
          closeLabel={t('close')}
          className="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-xl"
        >
          {order && (
            <ReviewModal
              key={order.orderCode}
              order={order}
              language={language}
              t={t}
              reload={() => void load()}
              synced={result => { setHeld(result); void load() }}
              done={key => { setSelected(null); setHeld(null); setNotice(t(key)); void load() }}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  )
}

const SourceBadge = ({ order, t }: { order: AdminOrder; t: T }) => (
  <Badge tone={order.provider === 'PAYOS' ? 'blue' : 'slate'}>
    {t(order.provider === 'PAYOS' ? 'srcPAYOS' : 'srcMANUAL')}
  </Badge>
)

/** Shown only when payOS reported a different amount; overpaid is amber because the admin settles it outside the system. */
const Received = ({ order, t, language }: { order: AdminOrder; t: T; language: Language }) =>
  order.amountPaid === null || order.amountPaid === order.amount
    ? null
    : (
      <p className={cn('text-xs', order.amountPaid > order.amount ? 'font-semibold text-tone-amber-fg' : 'text-muted-foreground')}>
        {t('payosReceived', { paid: vnd(order.amountPaid, language), total: vnd(order.amount, language) })}
      </p>
    )

/** Confirm (PENDING/EXPIRED) or review (PAID with the duplicate flag): amount is prefilled from the order but always re-checked by the admin; the server compares it.
 *  payOS orders (wireframe 8-5) have no manual form: only a check with payOS and, when flagged, closing the reconciliation flag. */
function ReviewModal({
  order,
  language,
  t,
  reload,
  synced,
  done,
}: {
  order: AdminOrder
  language: Language
  t: T
  reload: () => void
  synced: (result: AdminOrder) => void
  done: (key: 'okConfirm' | 'okDuplicate' | 'okReconciled') => void
}) {
  const payos = order.provider === 'PAYOS'
  const [checked, setChecked] = useState<{ text: string; paid: boolean } | null>(null)
  const [amount, setAmount] = useState(String(order.amount))
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [reloadable, setReloadable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [askConfirm, setAskConfirm] = useState(false)
  const [askClose, setAskClose] = useState(false)
  const value = amountText(amount)
  const ref = reference.trim()
  const valid = value !== null && ref.length >= 1 && ref.length <= 255
  const review = order.status === 'PAID'
  const money = (n: number) => vnd(n, language)

  const run = async (action: () => Promise<AdminOrder>, success: (result: AdminOrder) => 'okConfirm' | 'okDuplicate' | 'okReconciled', failure: string) => {
    setBusy(true)
    setError('')
    setReloadable(false)
    try {
      done(success(await action()))
    } catch (e) {
      setError(courseErrorText(e, language, failure))
      const code = e instanceof ApiError ? e.code : ''
      setReloadable(code === 'PAYMENT_STATE_INVALID' || code === 'ORDER_NOT_FOUND')
      // A newer payment (or no flag at all) means the list the admin saw is stale: refresh it, keep the flag as the server has it.
      if (code === 'PAYMENT_RECONCILIATION_STALE' || code === 'PAYMENT_RECONCILIATION_NOT_REQUIRED') reload()
    } finally {
      setBusy(false)
    }
  }
  const confirm = () => run(() => adminOrders.confirm(order.orderCode, value!, ref), result => result.needsReconciliation ? 'okDuplicate' : 'okConfirm', t('confirmFailed'))
  const close = () => run(() => adminOrders.reconcile(order.orderCode, order.payments.length), () => 'okReconciled', t('reconcileFailed'))
  const check = async () => {
    setBusy(true)
    setError('')
    setReloadable(false)
    setChecked(null)
    try {
      const result = await adminOrders.sync(order.orderCode)
      setChecked({ text: t(result.status === 'PAID' ? 'okConfirm' : 'payosNone'), paid: result.status === 'PAID' })
      synced(result)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PAYMENT_STATE_INVALID') {
        setError(t('notPayos'))
        reload()
      } else {
        setError(courseErrorText(e, language, t('checkFailed')))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DialogHeader className="tv-hero-wash gap-1.5 border-b border-border px-6 py-5 pr-14 text-left">
        <DialogTitle className="flex flex-wrap items-center gap-2 text-lg font-extrabold tracking-tight">
          <span>{t(payos ? 'orderTitle' : review ? 'reviewTitle' : 'sheetTitle', { code: order.orderCode })}</span>
          {payos && (
            <>
              <SourceBadge order={order} t={t} />
              <Badge tone={ORDER_TONE[order.status]}>{t(order.status)}</Badge>
            </>
          )}
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">{order.courseTitle} · {order.buyerName}</DialogDescription>
      </DialogHeader>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {error && (
          <div role="alert" className={alertBox}>
            <span>{error}</span>
            {reloadable && (
              <Button type="button" variant="outline" size="sm" className={touch} onClick={reload}>
                <RefreshCw aria-hidden />
                {t('reload')}
              </Button>
            )}
          </div>
        )}
        {checked && (
          <p
            role="status"
            className={cn(
              'rounded-xl border px-4 py-3 text-sm font-medium',
              checked.paid
                ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg'
                : 'border-tone-sky-border bg-tone-sky-bg text-tone-sky-fg',
            )}
          >
            {checked.text}
          </p>
        )}
        {order.needsReconciliation && (
          <p className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-tone-rose-fg">
            {t('dupBlock')}
          </p>
        )}

        {/* Amount Summary Card */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
          <p className="flex items-baseline justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-muted-foreground">
              <CreditCard aria-hidden className="size-4 text-accent-text" />
              {t('due')}
            </span>
            <span className="text-xl font-extrabold text-accent-text tabular-nums">{money(order.amount)}</span>
          </p>
          <Received order={order} t={t} language={language} />
          <p className="pt-1 text-xs leading-relaxed text-muted-foreground">{t(payos ? 'payosNoManual' : 'check')}</p>
        </div>

        {/* Recorded Payments */}
        {order.payments.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/70 p-4 text-sm dark:bg-background/50">
            <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{t('paymentsTitle', { n: order.payments.length })}</p>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm text-foreground/90">
              {order.payments.map(p => (
                <li key={`${p.reference}-${p.confirmedAt}`} className="rounded-lg border border-border/70 bg-card px-3 py-2 text-xs [overflow-wrap:anywhere]">
                  {p.reference} · {money(p.amount)} · {p.source} · {formatDate(p.confirmedAt, language, true)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Manual Bank Statement Form */}
        {!payos && (
          <div className="flex flex-col gap-3.5 rounded-xl border border-border bg-muted/30 p-4">
            {review && <p className="text-sm font-bold text-foreground">{t('addPayment')}</p>}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="s-amount" className={fieldLabel}>{t('stmtAmount')} *</Label>
              <Input
                id="s-amount"
                inputMode="numeric"
                className="h-9 rounded-lg bg-card pointer-coarse:min-h-11"
                value={amount}
                aria-invalid={value === null}
                onChange={e => setAmount(e.target.value)}
              />
              {value === null && <p className="text-xs text-danger">{t('amountInvalid')}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="s-ref" className={fieldLabel}>{t('stmtRef')} *</Label>
              <Input
                id="s-ref"
                maxLength={255}
                className="h-9 rounded-lg bg-card pointer-coarse:min-h-11"
                value={reference}
                aria-invalid={reference.length > 0 && !ref}
                onChange={e => setReference(e.target.value)}
              />
              <p className="flex justify-between text-xs text-muted-foreground">
                <span className="text-danger">{reference.length > 0 && !ref ? t('refInvalid') : ''}</span>
                <span className="tabular-nums">{reference.length}/255</span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-muted/25 px-6 py-4 max-sm:flex-col">
        {order.needsReconciliation && (
          <Button type="button" variant="outline" className={cn('sm:mr-auto', touch)} disabled={busy} onClick={() => setAskClose(true)}>
            {t('closeFlag')}
          </Button>
        )}
        {payos ? (
          <Button type="button" disabled={busy} className={touch} onClick={() => void check()}>
            {busy ? <Loader2 aria-hidden className="animate-spin" /> : <RefreshCw aria-hidden />}
            {t('payosCheck')}
          </Button>
        ) : (
          <Button type="button" disabled={!valid || busy} className={touch} onClick={() => setAskConfirm(true)}>
            {t('review')}
          </Button>
        )}
      </div>

      <AlertDialog open={askConfirm} onOpenChange={setAskConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmReceived')}</AlertDialogTitle>
            <AlertDialogDescription>{t('confirmQ', { amount: money(value ?? 0), code: order.orderCode, ref })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={touch}>{t('back')}</AlertDialogCancel>
            <AlertDialogAction className={touch} onClick={() => void confirm()}>{t('confirmReceived')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={askClose} onOpenChange={setAskClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('closeFlag')}</AlertDialogTitle>
            <AlertDialogDescription>{t('closeFlagQ', { n: order.payments.length })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={touch}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className={touch} onClick={() => void close()}>{t('markReconciled')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
