import { RefreshButton } from '@/components/RefreshButton'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Banknote, Building2, CheckCircle2, ImageOff, Landmark, TriangleAlert } from 'lucide-react'
import { cn } from 'cn'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../../components/EmptyState'
import { CopyButton } from '../../../components/MarkdownContent'
import { Pagination } from '../../../components/Pagination'
import { UserAvatar } from '../../../components/UserAvatar'
import { courseErrorText, payAdminText } from '../../../data/courseI18n'
import { adminPayouts, qrSrc, vnd } from '../../../services/courseService'
import { formatDate } from '../../Author/AuthorBlogsPage'
import { touch } from '../../Courses/courseParts'
import { RetryAlert, alertBox, fieldLabel, useLoad, type T } from '../../Author/Revenue/AuthorRevenuePage'
import { adminFinanceLinks, AdminHeader, AdminLink } from '../AdminHeader'
import type { AdminPayout, AuthorBalance } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

type Tab = 'owed' | 'history'

/** Admin payouts: debt list + history tabs; every number comes from the server and the Modal records exactly the account it shows. */
export function AdminPayoutsPage({ language = 'vi' }: { language?: Language }) {
  const t = payAdminText(language)
  const vi = language === 'vi'
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'history' ? 'history' : 'owed'
  const raw = Number(params.get('page'))
  const page = Number.isInteger(raw) && raw > 0 ? raw : 0
  const all = params.get('all') === 'true'
  const [selected, setSelected] = useState<AuthorBalance | null>(null)
  const [notice, setNotice] = useState('')
  const [warning, setWarning] = useState('')
  const owed = useLoad(tab === 'owed' ? () => adminPayouts.authors(page, !all) : null, `${tab}|${all}|${page}`, language, t('owedLoadError'))
  const history = useLoad(tab === 'history' ? () => adminPayouts.list(page) : null, `${tab}|${page}`, language, t('historyLoadError'))
  const money = (n: number) => vnd(n, language)

  // The Modal keeps the snapshot it was opened with (the transfer was made against it); a reload only feeds `current` for display. An emptied later page jumps back to the first.
  useEffect(() => {
    if (owed.data && !owed.data.content.length && page > 0) {
      setParams(prev => { const p = new URLSearchParams(prev); p.delete('page'); return p })
    }
  }, [owed.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (changes: Record<string, string>) => setParams(() => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(changes)) if (v) p.set(k, v)
    return p
  })
  const goPage = (next: number) => setParams(prev => {
    const p = new URLSearchParams(prev)
    if (next > 0) p.set('page', String(next))
    else p.delete('page')
    return p
  })
  const skeleton = (
    <div role="status" aria-label={t('owedLoading')} className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
    </div>
  )

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={t('kicker')}
        icon={Banknote}
        title={t('payoutsTitle')}
        description={vi ? 'Theo dõi số dư công nợ, quét mã VietQR để chuyển khoản và lưu chứng từ chi trả cho từng tác giả.' : 'Track author payout balances, transfer via VietQR and maintain a permanent payout audit log.'}
        links={adminFinanceLinks(language)}
        activePath="/admin/payouts"
        language={language}
        actions={<div className="flex flex-wrap items-center gap-2">
          <RefreshButton language={language} loading={owed.loading || history.loading} onClick={() => { void owed.reload(); void history.reload() }} />
          <div role="tablist" aria-label={t('payoutsTitle')} className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/80 p-1">
            {(['owed', 'history'] as const).map(key => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => go(key === 'owed' ? {} : { tab: key })}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center rounded-lg px-4 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  touch,
                  tab === key ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(key === 'owed' ? 'tabOwed' : 'tabHistory')}
              </button>
            ))}
          </div>
        </div>}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-7 sm:px-6 lg:px-8">
        {notice && (
          <p role="status" className="inline-flex items-center gap-2 rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm font-medium text-tone-green-fg">
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            {notice}
          </p>
        )}
        {warning && (
          <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3 text-sm font-medium text-tone-amber-fg">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            {warning}
          </div>
        )}

        {tab === 'owed' && (
          <div role="tabpanel" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs dark:shadow-none">
              <div className="flex items-center gap-2.5 pointer-coarse:min-h-11">
                <Checkbox id="show-all" checked={all} onCheckedChange={v => go(v === true ? { all: 'true' } : {})} />
                <Label htmlFor="show-all" className="cursor-pointer text-sm font-medium">{t('showAll')}</Label>
              </div>
              <AdminLink to="/admin/revenue" className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline">
                {vi ? 'Xem báo cáo doanh thu' : 'View revenue report'}
                <ArrowRight aria-hidden className="size-3.5" />
              </AdminLink>
            </div>

            {owed.error ? (
              <RetryAlert message={owed.error} t={t} onRetry={() => void owed.reload()} />
            ) : owed.loading && !owed.data ? (
              skeleton
            ) : owed.data && (!owed.data.content.length ? (
              <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
                <EmptyState icon={Banknote} title={t('owedEmpty')} />
              </Card>
            ) : (
              <>
                <ul aria-busy={owed.loading} className={cn('m-0 flex list-none flex-col gap-3 p-0 transition-opacity', owed.loading && 'opacity-60')}>
                  {owed.data.content.map(a => (
                    <li
                      key={a.authorId}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs transition-colors hover:border-primary/35 max-sm:flex-col max-sm:items-stretch dark:shadow-none',
                        a.balanceAmount > 0 && 'border-l-4 border-l-primary',
                      )}
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <UserAvatar name={a.fullName} className="size-9" />
                          <div className="flex min-w-0 flex-col">
                            <span className="font-bold text-foreground [overflow-wrap:anywhere]">{a.fullName}</span>
                            <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{a.email}</span>
                          </div>
                          {a.account ? (
                            <Badge tone="slate" className="ml-auto sm:ml-2">
                              <Building2 aria-hidden className="size-3" />
                              {a.account.bankName}
                            </Badge>
                          ) : (
                            <Badge tone="amber" className="ml-auto sm:ml-2">
                              <TriangleAlert aria-hidden className="size-3" />
                              {vi ? 'Chưa có tài khoản' : 'No bank account'}
                            </Badge>
                          )}
                        </div>
                        <dl className="m-0 grid grid-cols-3 gap-3 rounded-xl border border-border/80 bg-background/70 p-3 dark:bg-background/50">
                          {([['earned', a.earnedAmount], ['paid', a.paidOutAmount], ['owed', a.balanceAmount]] as const).map(([key, value]) => (
                            <div key={key} className="flex flex-col gap-0.5">
                              <dt className={fieldLabel}>{t(key)}</dt>
                              <dd className={cn('m-0 text-sm font-bold tabular-nums sm:text-base', key === 'owed' && value > 0 ? 'text-accent-text' : 'text-foreground')}>
                                {money(value)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                      {a.balanceAmount > 0 && (
                        <Button
                          className={cn('shrink-0 rounded-xl px-5 max-sm:w-full', touch)}
                          aria-label={t('payBtnFor', { name: a.fullName })}
                          onClick={() => { setNotice(''); setWarning(''); setSelected(a) }}
                        >
                          <Banknote aria-hidden />
                          {t('payBtn')}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
                <Pagination language={language} page={page} totalPages={owed.data.totalPages} loading={owed.loading} onPageChange={goPage} />
              </>
            ))}
          </div>
        )}

        {tab === 'history' && (
          <div role="tabpanel" className="flex flex-col gap-4">
            {history.error ? (
              <RetryAlert message={history.error} t={t} onRetry={() => void history.reload()} />
            ) : history.loading && !history.data ? (
              skeleton
            ) : history.data && (!history.data.content.length ? (
              <Card className="rounded-2xl border border-border bg-card p-8 text-center shadow-2xs dark:shadow-none">
                <p className="text-sm text-muted-foreground">{t('payoutEmpty')}</p>
              </Card>
            ) : (
              <>
                <ul aria-busy={history.loading} className={cn('m-0 flex list-none flex-col gap-3 p-0 transition-opacity', history.loading && 'opacity-60')}>
                  {history.data.content.map(p => <PayoutRow key={p.id} p={p} language={language} t={t} withAuthor />)}
                </ul>
                <Pagination language={language} page={page} totalPages={history.data.totalPages} loading={history.loading} onPageChange={goPage} />
              </>
            ))}
          </div>
        )}
      </div>

      {/* Centered Frosted-Backdrop Author Payout Modal */}
      <Dialog open={selected !== null} onOpenChange={next => { if (!next) setSelected(null) }}>
        <DialogContent
          closeLabel={t('close')}
          className="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-2xl"
        >
          {selected && (
            <PayoutModal
              key={selected.authorId}
              author={selected}
              language={language}
              t={t}
              money={money}
              reload={() => void owed.reload()}
              current={owed.loading ? undefined : owed.data?.content.find(a => a.authorId === selected.authorId)}
              done={changed => {
                setSelected(null)
                setNotice(t('recordOk'))
                setWarning(changed ? t('accountChanged') : '')
                void owed.reload()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  )
}

function PayoutRow({ p, language, t, withAuthor }: { p: AdminPayout; language: Language; t: T; withAuthor?: boolean }) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-base font-extrabold text-foreground tabular-nums">
          {vnd(p.amount, language)}
          {withAuthor && <span className="font-semibold text-foreground/90"> · {p.authorName}</span>}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{formatDate(p.createdAt, language, true)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="slate" className="font-mono text-xs">{p.bankReference}</Badge>
      </div>
      <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
        {t('historyLine', { bank: p.bankName, no: p.accountNo, holder: p.accountName })}
      </p>
      <p className="text-xs text-muted-foreground">{t('recordedBy', { name: p.recordedByName })}</p>
    </li>
  )
}

function PayoutModal({
  author,
  current,
  language,
  t,
  money,
  reload,
  done,
}: {
  author: AuthorBalance
  current?: AuthorBalance
  language: Language
  t: T
  money: (n: number) => string
  reload: () => void
  done: (accountChanged: boolean) => void
}) {
  const { account, vietQr } = author
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [qrFailed, setQrFailed] = useState(false)
  const [stale, setStale] = useState(false)
  const history = useLoad(() => adminPayouts.list(0, author.authorId), author.authorId, language, t('historyLoadError'))
  const ref = reference.trim()
  const valid = ref.length >= 1 && ref.length <= 255
  const src = vietQr ? qrSrc(vietQr.imageUrl) : null

  const record = async () => {
    if (!account) return
    setBusy(true)
    setError('')
    try {
      const result = await adminPayouts.record({
        authorId: author.authorId,
        amount: author.balanceAmount,
        bankReference: ref,
        bankId: account.bankId,
        accountNo: account.accountNo,
        accountName: account.accountName,
      })
      done(result.accountChanged === true)
    } catch (e) {
      setError(courseErrorText(e, language, t('recordFailed')))
      if ((e as { code?: string }).code === 'PAYOUT_EXCEEDS_BALANCE') { setStale(true); reload() }
      setBusy(false)
    }
  }

  const rows = account
    ? [
        { label: t('bank'), value: account.bankName },
        { label: t('accountNo'), value: account.accountNo, copy: true },
        { label: t('accountName'), value: account.accountName, copy: true },
      ]
    : []

  return (
    <>
      <DialogHeader className="tv-hero-wash flex-row items-center gap-3.5 border-b border-border px-6 py-5 pr-14 text-left">
        <UserAvatar name={author.fullName} className="size-12 shrink-0 text-base ring-2 ring-border" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">{t('sheetPay', { name: author.fullName })}</DialogTitle>
          <DialogDescription className="truncate text-sm text-muted-foreground">{author.email}</DialogDescription>
        </div>
      </DialogHeader>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
        {error && <div role="alert" className={alertBox}><span>{error}</span></div>}
        {stale && (
          <p className="rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3 text-sm font-medium text-tone-amber-fg">
            {current ? t('staleOwed', { amount: money(current.balanceAmount) }) : t('staleChanged')}
          </p>
        )}

        {!account ? (
          <div role="alert" className="rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3.5 text-sm font-medium text-tone-amber-fg">
            {t('noAccountAuthor')}
          </div>
        ) : (
          <>
            {/* Fixed Amount Highlight Banner */}
            <p className="flex flex-wrap items-baseline justify-between gap-3 rounded-xl border border-primary-soft-border bg-primary-soft/30 px-4 py-3.5 text-sm">
              <span className="font-semibold text-foreground">{t('amountToSend')}</span>
              <span className="text-xl font-extrabold text-accent-text tabular-nums">
                {money(author.balanceAmount)}{' '}
                <span className="text-xs font-normal text-muted-foreground">({t('fixedAmount')})</span>
              </span>
            </p>

            {/* VietQR + Bank Details Card */}
            <div className="flex flex-col items-center gap-5 rounded-xl border border-border bg-background/70 p-4 sm:flex-row sm:items-start dark:bg-background/50">
              {src && !qrFailed ? (
                <div className="shrink-0 rounded-xl border border-border bg-white p-2 shadow-2xs">
                  <img
                    src={src}
                    alt={t('qrAlt', { name: author.fullName })}
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    width={152}
                    height={152}
                    className="size-38 rounded-lg object-contain"
                  />
                </div>
              ) : (
                <div className="flex size-40 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
                  <ImageOff className="size-5" aria-hidden />
                  {t('qrUnavailable')}
                </div>
              )}

              <dl className="m-0 flex min-w-0 flex-1 flex-col gap-3 self-stretch">
                {rows.map(row => (
                  <div key={row.label} className="flex flex-col gap-0.5 rounded-lg border border-border/70 bg-card px-3 py-2">
                    <dt className={fieldLabel}>{row.label}</dt>
                    <dd className="m-0 flex items-center justify-between gap-2 text-sm font-semibold text-foreground tabular-nums [overflow-wrap:anywhere]">
                      <span>{row.value}</span>
                      {row.copy && (
                        <CopyButton
                          language={language}
                          label={t('copyWhat', { what: row.label.toLowerCase() })}
                          text={() => row.value}
                        />
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className="flex items-start gap-2.5 rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3 text-xs leading-relaxed font-medium text-tone-amber-fg">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t('holderCheck')}</span>
            </p>

            {/* Record Transfer Section */}
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="payout-ref" className={fieldLabel}>{t('reference')} *</Label>
                <Input
                  id="payout-ref"
                  maxLength={255}
                  autoComplete="off"
                  className="h-9 rounded-lg bg-card pointer-coarse:min-h-11"
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">{t('referenceHint')}</p>
              </div>
              <Button
                type="button"
                className={cn('rounded-xl sm:self-end', touch)}
                disabled={!valid || busy || stale || author.balanceAmount <= 0}
                onClick={() => setAsking(true)}
              >
                <Landmark aria-hidden />
                {t('recordBtn')}
              </Button>
            </div>
          </>
        )}

        {/* Author History */}
        <section aria-label={t('authorHistory')} className="flex flex-col gap-2.5 border-t border-border pt-4">
          <h3 className={fieldLabel}>{t('authorHistory')}</h3>
          {history.error ? (
            <RetryAlert message={history.error} t={t} onRetry={() => void history.reload()} />
          ) : history.data && (
            history.data.content.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {history.data.content.map(p => <PayoutRow key={p.id} p={p} language={language} t={t} />)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('payoutEmpty')}</p>
            )
          )}
        </section>
      </div>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('recordBtn')}</AlertDialogTitle>
            <AlertDialogDescription>{t('recordQ', { amount: money(author.balanceAmount), name: author.fullName })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={touch}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className={touch} onClick={() => void record()}>{t('confirm')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
