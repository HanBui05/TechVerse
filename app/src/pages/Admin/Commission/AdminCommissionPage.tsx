import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, CheckCircle2, Info, Percent, RefreshCw, Sliders } from 'lucide-react'
import { cn } from 'cn'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { courseErrorText, payAdminText } from '../../../data/courseI18n'
import { authorShare, commission, rateBps, vnd } from '../../../services/courseService'
import { formatDate } from '../../Author/AuthorBlogsPage'
import { touch } from '../../Courses/courseParts'
import { adminFinanceLinks, AdminHeader, AdminLink } from '../AdminHeader'
import type { CommissionPolicy } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

const EXAMPLE_PRICE = 350_000
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
const percent = (bps: number) => `${bps / 100}%`

/** Platform commission (wireframe 4c-3): only the active policy exists in the API; every change reloads it from the server. */
export function AdminCommissionPage({ language = 'vi' }: { language?: Language }) {
  const t = payAdminText(language)
  const vi = language === 'vi'
  const [policy, setPolicy] = useState<CommissionPolicy | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [notice, setNotice] = useState('')
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)
  const bps = rateBps(text)

  const load = useCallback(async () => {
    const id = ++latest.current
    setError('')
    try {
      const result = await commission.get()
      if (id === latest.current) { setPolicy(result); setLoaded(true) }
    } catch (e) {
      if (id === latest.current) { setLoaded(false); setError(courseErrorText(e, language, t('rateLoadError'))) }
    }
  }, [language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])

  const save = async () => {
    setBusy(true)
    setFieldError('')
    setNotice('')
    try {
      const next = await commission.change(bps!)
      // The server returns the existing policy when the rate is the same.
      setNotice(t(policy && next.id === policy.id ? 'rateUnchanged' : 'rateUpdated'))
      setText('')
      await load()
    } catch (e) {
      setFieldError(courseErrorText(e, language, t('rateFailed')))
    } finally {
      setBusy(false)
    }
  }
  const shown = text.trim() !== '' && bps === null ? t('rateInvalid') : fieldError
  const example = bps === null ? null : authorShare(EXAMPLE_PRICE, bps)
  const activePlatformPct = policy ? Math.min(100, Math.max(0, policy.rateBps / 100)) : 0
  const previewPlatformPct = bps !== null ? Math.min(100, Math.max(0, bps / 100)) : 0

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={t('kicker')}
        icon={Percent}
        title={t('commissionTitle')}
        description={vi ? 'Cấu hình tỷ lệ hoa hồng nền tảng áp dụng cho các đơn mua khóa học mới và xem trước tỷ lệ chia doanh thu.' : 'Configure the active platform commission rate for new course orders and preview the revenue split.'}
        links={adminFinanceLinks(language)}
        activePath="/admin/commission"
        language={language}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {notice && (
          <p role="status" className="inline-flex items-center gap-2 rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm font-medium text-tone-green-fg">
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            {notice}
          </p>
        )}

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-4 text-sm text-danger">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" className={cn('rounded-full', touch)} onClick={() => void load()}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        ) : !loaded ? (
          <div role="status" aria-label={t('rateLoading')} className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-56 rounded-2xl lg:col-span-5" />
            <Skeleton className="h-56 rounded-2xl lg:col-span-7" />
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Active Policy Card */}
            <section
              aria-label={t('current')}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-2xs lg:col-span-5 dark:shadow-none"
            >
              <div className="flex items-center gap-2.5 border-b border-border/80 pb-3.5">
                <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-accent-text">
                  <Percent className="size-4" />
                </span>
                <h2 className="text-sm font-bold tracking-tight text-foreground">{t('current')}</h2>
              </div>

              {policy ? (
                <>
                  <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
                    <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <span className="text-sm text-muted-foreground">{t('platformKeeps')}</span>
                      <span className="text-4xl font-extrabold tracking-tight text-accent-text tabular-nums">{percent(policy.rateBps)}</span>
                      <span className="text-sm font-medium text-muted-foreground tabular-nums">({policy.rateBps} bps)</span>
                    </p>
                    {/* Visual proportion bar (decorative) */}
                    <div aria-hidden className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full bg-primary transition-all duration-300" style={{ width: `${activePlatformPct}%` }} />
                      <div className="h-full flex-1 bg-tone-green-fg/70" />
                    </div>
                  </div>

                  <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays aria-hidden className="size-4 shrink-0 text-accent-text" />
                    <span>{t('policy', { date: formatDate(policy.effectiveFrom, language, true) })}</span>
                  </p>

                  <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/35 p-3.5 text-xs leading-relaxed text-muted-foreground">
                    <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-text" />
                    <p>{t('policyNote')}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 border-t border-border/70 pt-3 text-xs font-semibold">
                    <AdminLink to="/admin/revenue" className="inline-flex items-center gap-1 text-accent-text hover:underline">
                      {vi ? 'Xem báo cáo doanh thu' : 'View revenue report'}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </AdminLink>
                    <AdminLink to="/admin/payouts" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline">
                      {vi ? 'Chi trả tác giả' : 'Author payouts'}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </AdminLink>
                  </div>
                </>
              ) : (
                <p className="rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3.5 text-sm font-medium text-tone-amber-fg">
                  {t('noPolicy')}
                </p>
              )}
            </section>

            {/* Change Commission Rate Card */}
            <Card className="gap-0 rounded-2xl border border-border bg-card p-6 shadow-2xs lg:col-span-7 dark:shadow-none">
              <form
                onSubmit={e => { e.preventDefault(); if (bps !== null) setAsk(true) }}
                className="flex flex-col gap-5"
              >
                <div className="flex items-center gap-2.5 border-b border-border/80 pb-3.5">
                  <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-accent-text">
                    <Sliders className="size-4" />
                  </span>
                  <h2 className="text-base font-bold tracking-tight text-foreground">{t('changeTitle')}</h2>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="rate" className={fieldLabel}>{t('newRate')} *</Label>
                  <div className="flex flex-wrap items-center gap-3 max-sm:flex-col max-sm:items-stretch">
                    <Input
                      id="rate"
                      inputMode="decimal"
                      placeholder="0 – 100"
                      className="h-10 rounded-lg bg-background/70 font-semibold tabular-nums pointer-coarse:min-h-11 sm:max-w-44"
                      value={text}
                      aria-invalid={Boolean(shown)}
                      onChange={e => { setText(e.target.value); setFieldError('') }}
                    />
                    {bps !== null && (
                      <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold text-foreground tabular-nums">
                        = {bps} bps
                      </span>
                    )}
                    <Button type="submit" disabled={bps === null || busy} className={cn('rounded-xl px-5', touch)}>
                      {t('saveRate')}
                    </Button>
                  </div>
                  {shown && <p className="text-xs font-medium text-danger">{shown}</p>}
                </div>

                {example && (
                  <div className="flex flex-col gap-3 rounded-xl border border-primary-soft-border bg-primary-soft/30 p-4">
                    <p className="text-sm leading-relaxed text-foreground">
                      {t('example', {
                        price: vnd(EXAMPLE_PRICE, language),
                        platform: vnd(example.platform, language),
                        author: vnd(example.author, language),
                      })}
                    </p>
                    <div aria-hidden className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full bg-primary transition-all duration-300" style={{ width: `${previewPlatformPct}%` }} />
                      <div className="h-full flex-1 bg-tone-green-fg/75" />
                    </div>
                  </div>
                )}
              </form>
            </Card>
          </div>
        )}
      </div>

      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('changeRate')}</AlertDialogTitle>
            <AlertDialogDescription>{t('rateQ', { rate: bps === null ? '' : bps / 100 })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={touch}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction className={touch} onClick={() => void save()}>{t('changeRate')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
