import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Clock, Dumbbell, History, Layers, ListChecks, RefreshCw, RotateCcw } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { Pagination } from '../../components/Pagination'
import { practiceErrorKind, practiceErrorText, practiceText, typeLabel } from '../../data/exerciseI18n'
import { practice } from '../../services/exerciseService'
import { formatDate } from '../Author/AuthorBlogsPage'
import { touch } from '../Courses/courseParts'
import { PracticeResult, duration } from './PracticeResult'
import type { Page } from '../../types/articles'
import type { PracticeAttempt } from '../../types/exercises'
import type { Language } from '../../types/preferences'

const score = (a: PracticeAttempt, t: ReturnType<typeof practiceText>) => t(a.type === 'FLASHCARD' ? 'scoreCards' : 'scoreQuiz', { correct: a.correctCount, total: a.totalCount, percent: a.percent })

function scoreChipStyle(percent: number) {
  if (percent >= 80) return 'border-tone-green-border bg-tone-green-bg text-tone-green-fg'
  if (percent >= 50) return 'border-tone-amber-border bg-tone-amber-bg text-tone-amber-fg'
  return 'border-tone-rose-border bg-tone-rose-bg text-tone-rose-fg'
}

/** `/me/practice` (wireframe 6f): my attempts, newest first; each row opens the stored review. */
export function PracticeHistoryPage({ language = 'vi' }: { language?: Language }) {
  const t = practiceText(language)
  const [pageIndex, setPageIndex] = useState(0)
  const [data, setData] = useState<Page<PracticeAttempt> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await practice.history(pageIndex)) }
    catch (e) { setData(null); setError(practiceErrorText(e, language, t('loadError'))) }
    finally { setLoading(false) }
  }, [pageIndex, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
    <section className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/practice" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden />{t('back')}
          </Link>
          {data && data.content.length > 0 && <Button asChild size="sm" variant="outline" className={cn('rounded-full bg-card/85 px-4', touch)}>
            <Link to="/practice"><Dumbbell className="size-3.5 text-accent-text" aria-hidden />{t('toPractice')}</Link>
          </Button>}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary-soft-border bg-primary-soft text-accent-text">
            <History className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{t('historyTitle')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {data
                ? (language === 'vi' ? `${data.totalElements} lượt luyện tập đã lưu` : `${data.totalElements} saved attempts`)
                : (language === 'vi' ? 'Theo dõi tiến độ và xem lại chi tiết từng lượt làm bài.' : 'Track your progress and review every past attempt.')}
            </p>
          </div>
        </div>
      </div>
    </section>

    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
      {error
        ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => void load()}><RefreshCw aria-hidden />{t('retry')}</Button></div>
        : loading && !data
          ? <div role="status" aria-label={t('loading')} className="flex flex-col gap-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          : data && !data.content.length
            ? <EmptyState icon={History} title={t('historyEmpty')} action={<Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/practice">{t('toPractice')}</Link></Button>} />
            : data && <ul aria-label={t('historyTitle')} aria-busy={loading} className="flex list-none flex-col gap-3">{data.content.map(attempt => {
                const TypeIcon = attempt.type === 'FLASHCARD' ? Layers : ListChecks
                return <li key={attempt.id}>
                  <Link to={`/me/practice/${attempt.id}`} className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">
                    <Card className="flex-row items-center justify-between gap-4 rounded-2xl p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md motion-reduce:transition-none sm:px-5 dark:shadow-none">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span aria-hidden className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl border text-sm font-extrabold tabular-nums', scoreChipStyle(attempt.percent))}>
                          {attempt.percent}%
                        </span>
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-foreground transition-colors group-hover:text-accent-text [overflow-wrap:anywhere]">{attempt.title}</span>
                            <Badge variant="secondary" className="gap-1 font-medium text-muted-foreground"><TypeIcon className="size-3" aria-hidden />{typeLabel[attempt.type][language]}</Badge>
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground sm:text-sm">
                            <span className="font-medium text-foreground/85">{score(attempt, t)}</span>
                            <span aria-hidden>·</span>
                            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{duration(attempt.durationSeconds, t)}</span>
                            <span aria-hidden>·</span>
                            <span>{formatDate(attempt.completedAt, language, true)}</span>
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text" aria-hidden />
                    </Card>
                  </Link>
                </li>
              })}</ul>}
      {data && !error && <Pagination language={language} page={pageIndex} totalPages={data.totalPages} loading={loading} onPageChange={setPageIndex} />}
    </div>
  </main>
}

/** `/me/practice/:attemptId`: the stored snapshot, even when the set was hidden or removed meanwhile (then no retake button). */
export function PracticeAttemptReviewPage({ language = 'vi' }: { language?: Language }) {
  const { attemptId = '' } = useParams()
  const t = practiceText(language)
  const [attempt, setAttempt] = useState<PracticeAttempt | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [error, setError] = useState('')
  const [available, setAvailable] = useState<boolean | null>(null)
  const [run, setRun] = useState(0)
  useEffect(() => {
    let live = true
    setState('loading'); setAvailable(null)
    practice.attempt(attemptId).then(result => {
      if (!live) return
      setAttempt(result); setState('ready')
      practice.detail(result.exerciseSetId).then(() => live && setAvailable(true), () => live && setAvailable(false))
    }, e => { if (live) { setState(practiceErrorKind(e) === 'attemptNotFound' ? 'missing' : 'error'); setError(practiceErrorText(e, language, t('loadError'))) } })
    return () => { live = false }
  }, [attemptId, run, language]) // eslint-disable-line react-hooks/exhaustive-deps

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-24 sm:pb-12">
    {state === 'ready' && attempt && <section className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/me/practice" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden />{t('backHistory')}
          </Link>
          <span className="text-xs text-muted-foreground">{formatDate(attempt.completedAt, language, true)}</span>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-3xl [overflow-wrap:anywhere]">{attempt.title}</h1>
      </div>
    </section>}

    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
      {state === 'loading' && <div role="status" aria-label={t('loading')} className="flex flex-col gap-4"><Skeleton className="h-24 w-full rounded-2xl" /><Skeleton className="h-44 w-full rounded-2xl" /></div>}
      {state === 'missing' && <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center"><p className="text-base font-bold">{t('attemptNotFound')}</p><Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/me/practice">{t('toHistory')}</Link></Button></div>}
      {state === 'error' && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger"><span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}><RefreshCw aria-hidden />{t('retry')}</Button></div>}
      {state === 'ready' && attempt && <PracticeResult attempt={attempt} language={language} actions={<>
        {available && <Button asChild className={cn('rounded-full px-5', touch)}><Link to={`/practice/${attempt.exerciseSetId}/attempt`}><RotateCcw aria-hidden />{t(attempt.type === 'FLASHCARD' ? 'reviewAgain' : 'attemptAgain')}</Link></Button>}
        {available === false && <p className="text-sm text-muted-foreground">{t('setGone')}</p>}
      </>} />}
    </div>
  </main>
}
