import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, UNSAFE_DataRouterContext, useBlocker, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CircleAlert, Keyboard, Layers, ListChecks, RefreshCw, RotateCcw, RotateCw, X } from 'lucide-react'
import { cn } from 'cn'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { MarkdownContent } from '../../components/MarkdownContent'
import { practiceErrorKind, practiceErrorText, practiceText, typeLabel, type PracticeErrorKind } from '../../data/exerciseI18n'
import { ApiError } from '../../services/api/client'
import { attemptBody, fenced, practice, unansweredCount } from '../../services/exerciseService'
import { ProgressBar, touch } from '../Courses/courseParts'
import { PracticeResult } from './PracticeResult'
import type { CardQuestion, PracticeAttempt, PracticeQuestions, QuizQuestion } from '../../types/exercises'
import type { Language } from '../../types/preferences'

type Marks = Record<string, number | boolean | null>
const letter = (i: number) => String.fromCharCode(65 + i)
const isField = (target: EventTarget | null) => { const el = target as HTMLElement | null; return !!el && (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName) || el.isContentEditable) }

/** Blocks in-app navigation while answers are unsent; needs a data router (see main.tsx). */
function LeaveGuard({ dirty, language }: { dirty: boolean; language: Language }) {
  const t = practiceText(language)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  return <AlertDialog open={blocker.state === 'blocked'}>
    <AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{t('leave')}</AlertDialogTitle></AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel className={touch} onClick={() => blocker.reset?.()}>{t('stay')}</AlertDialogCancel>
        <AlertDialogAction className={touch} onClick={() => blocker.proceed?.()}>{t('leaveNow')}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}

/** Quiz / flashcard attempt (wireframe 6c–6e). Answers live only in memory: F5 starts over, the server never keeps a draft. */
export function PracticeAttemptPage({ language = 'vi' }: { language?: Language }) {
  const { id = '' } = useParams()
  const t = practiceText(language)
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  const [run, setRun] = useState(0)
  const [load, setLoad] = useState<'loading' | 'ready' | 'error' | 'gone' | 'forbidden' | 'login'>('loading')
  const [loadError, setLoadError] = useState('')
  const [data, setData] = useState<PracticeQuestions | null>(null)
  const [title, setTitle] = useState('')
  const [marks, setMarks] = useState<Marks>({})
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ kind: PracticeErrorKind; text: string; rate: boolean } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [result, setResult] = useState<PracticeAttempt | null>(null)
  const key = useRef<string | null>(null)
  const startedAt = useRef(Date.now())
  const questionHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let live = true
    setLoad('loading'); setLoadError(''); setData(null); setMarks({}); setIndex(0); setFlipped(false); setProblem(null); setResult(null); key.current = null
    practice.detail(id).then(set => { if (live) setTitle(set.title) }, () => {})
    practice.questions(id).then(questions => { if (!live) return; startedAt.current = Date.now(); setData(questions); setLoad('ready') }, error => {
      if (!live) return
      const kind = practiceErrorKind(error)
      setLoad(kind === 'login' ? 'login' : kind === 'gone' ? 'gone' : kind === 'forbidden' ? 'forbidden' : 'error')
      setLoadError(practiceErrorText(error, language, t('questionsError')))
    })
    return () => { live = false }
  }, [id, run, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const questions = data?.questions ?? []
  const ids = questions.map(q => q.id)
  const card = data?.type === 'FLASHCARD'
  // After a failed submit whose outcome is unknown the answers stay frozen, so a retry with the same key can only return the stored attempt.
  const frozen = problem?.kind === 'retry'
  const dirty = !result && load === 'ready' && Object.values(marks).some(value => value !== null)

  const submit = useCallback(async (current: Marks) => {
    if (!data || busy) return
    key.current ??= crypto.randomUUID()
    setBusy(true); setProblem(null); setConfirming(false)
    try {
      const seconds = Math.min(86400, Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)))
      const attempt = await practice.submit(id, attemptBody(data.type, data.questions.map(q => q.id), current, seconds), key.current)
      key.current = null
      setResult(attempt)
    } catch (error) {
      const kind = practiceErrorKind(error)
      if (kind === 'login') setLoad('login')
      else if (kind === 'gone') setLoad('gone')
      else { if (kind === 'restart') key.current = null; setProblem({ kind, text: practiceErrorText(error, language, t('loadError')), rate: error instanceof ApiError && error.code === 'EXERCISE_RATE_LIMITED' }) }
    } finally { setBusy(false) }
  }, [data, busy, id, language]) // eslint-disable-line react-hooks/exhaustive-deps

  // `toggle` is the click on the option already chosen (clears it); `select` is any change, which is also what arrow keys and screen readers fire.
  const choose = (qid: string, i: number | null) => setMarks(m => ({ ...m, [qid]: i }))
  const pick = (qid: string, i: number) => choose(qid, marks[qid] === i ? null : i)
  const go = (to: number) => { if (to >= 0 && to < questions.length && !busy) { setIndex(to); setFlipped(false); setListOpen(false); questionHeading.current?.focus() } }
  const mark = (remembered: boolean) => {
    const next = { ...marks, [questions[index].id]: remembered }
    setMarks(next)
    if (index === questions.length - 1) void submit(next); else go(index + 1)
  }
  const askSubmit = () => unansweredCount(ids, marks as Record<string, number | null>) > 0 ? setConfirming(true) : void submit(marks)

  useEffect(() => {
    if (load !== 'ready' || result || busy || frozen || confirming || !data) return
    const onKey = (e: KeyboardEvent) => {
      if (isField(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (card) { if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f) } else if (e.key === 'ArrowLeft') go(index - 1); return }
      const q = questions[index] as QuizQuestion
      if (/^[1-6]$/.test(e.key) && Number(e.key) <= q.options.length) pick(q.id, Number(e.key) - 1)
      else if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [load, result, busy, frozen, confirming, data, card, index]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const shell = (body: ReactNode) => <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 pb-32 sm:px-6 lg:pb-12">{body}</main>
  const notice = (text: string, link: ReactNode = <Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/practice">{t('toList')}</Link></Button>) =>
    shell(<div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center"><p className="text-base font-bold">{text}</p>{link}</div>)

  if (load === 'login') return <Navigate to="/login" replace state={{ returnTo: `/practice/${id}/attempt` }} />
  if (load === 'gone') return notice(t('gone'))
  if (load === 'forbidden') return notice(practiceErrorText(new ApiError('', 403, 'ACCESS_DENIED'), language, ''), undefined)
  if (load === 'loading') return shell(<div role="status" aria-label={t('loading')} className="flex flex-col gap-4"><Skeleton className="h-24 w-full rounded-2xl" /><Skeleton className="h-64 w-full rounded-2xl" /></div>)
  if (load === 'error') return notice(loadError, <Button type="button" variant="outline" className={cn('rounded-full', touch)} onClick={() => setRun(r => r + 1)}><RefreshCw aria-hidden />{t('retry')}</Button>)

  const restart = () => setRun(r => r + 1)
  if (result) return <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
    <section className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6 sm:px-6 lg:px-8">
        <Link to="/practice" className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden />{t('back')}
        </Link>
        <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl [overflow-wrap:anywhere]">{title || result.title}</h1>
      </div>
    </section>
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <PracticeResult attempt={result} language={language} actions={<>
        <Button type="button" className={cn('rounded-full px-5', touch)} onClick={restart}><RotateCcw aria-hidden />{card ? t('reviewAgain') : t('attemptAgain')}</Button>
        <Button asChild variant="outline" className={cn('rounded-full px-5', touch)}><Link to="/practice">{t('toList')}</Link></Button>
      </>} />
    </div>
  </main>

  const total = questions.length
  const current = questions[index]
  const percent = Math.round(((index + 1) / total) * 100)
  const answered = (qid: string) => marks[qid] !== undefined && marks[qid] !== null
  const doneCount = questions.filter(item => answered(item.id)).length
  const ModeIcon = card ? Layers : ListChecks

  const failure = problem && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
    <span className="flex items-center gap-2"><CircleAlert className="size-4 shrink-0" aria-hidden />{problem.text}</span>
    {problem.kind === 'restart'
      ? <Button type="button" size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={restart}><RotateCcw aria-hidden />{t('attemptAgain')}</Button>
      : <Button type="button" size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={() => void submit(marks)}><RefreshCw aria-hidden />{t(problem.rate ? 'resubmit' : 'retry')}</Button>}
  </div>

  const topBar = <header className="tv-hero-wash w-full border-b border-border">
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/practice" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden />{t('back')}
          </Link>
          {data && <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text">
            <ModeIcon className="size-3.5" aria-hidden />{typeLabel[data.type][language]}
          </span>}
        </div>
        <div className="flex items-center gap-2">
          {!card && <span className="rounded-full border border-border bg-card/85 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {language === 'vi' ? `Đã làm ${doneCount}/${total}` : `${doneCount}/${total} answered`}
          </span>}
          <span className="rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-xs font-bold tabular-nums text-accent-text">{percent}%</span>
        </div>
      </div>
      {title && <h1 className="text-lg font-extrabold tracking-tight text-foreground sm:text-2xl [overflow-wrap:anywhere]">{title}</h1>}
      <ProgressBar percent={percent} label={t('progressLabel')} />
    </div>
  </header>

  if (card) {
    const c = current as CardQuestion
    return <main className="tw-page flex min-w-0 flex-1 flex-col pb-36 lg:pb-12">
      {topBar}
      {dataRouter && <LeaveGuard dirty={dirty} language={language} />}
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 ref={questionHeading} tabIndex={-1} className="inline-flex items-center rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent-text outline-none">{t('cardProgress', { n: index + 1, total })}</h2>
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            <Keyboard className="size-3.5" aria-hidden />
            {language === 'vi' ? 'Nhấn Space hoặc chạm vào thẻ để lật' : 'Press Space or tap card to flip'}
          </span>
        </div>

        <Card
          key={`${c.id}-${flipped}`}
          onClick={() => setFlipped(f => !f)}
          className={cn(
            'tv-page-enter min-h-72 cursor-pointer justify-between gap-5 overflow-hidden rounded-2xl border-border border-t-4 bg-card p-6 shadow-sm transition-all duration-200 hover:border-primary/45 sm:min-h-80 sm:p-8 dark:shadow-none',
            flipped ? 'border-t-primary' : 'border-t-primary/35',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={cn(
              'inline-flex rounded-full border px-3 py-0.5 text-xs font-bold tracking-wide uppercase',
              flipped ? 'border-primary bg-primary text-primary-foreground' : 'border-primary-soft-border bg-primary-soft text-accent-text',
            )}>{flipped ? t('back2') : t('front')}</p>
            <RotateCw className="size-4 text-muted-foreground" aria-hidden />
          </div>

          <div aria-live="polite" className="my-auto text-base leading-relaxed sm:text-lg">
            <MarkdownContent content={flipped ? c.back : c.front} language={language} />
            {flipped && c.explanation && <div className="mt-5 rounded-xl border border-border/80 border-l-4 border-l-primary bg-muted/45 p-4 text-sm">
              <p className="mb-1 font-bold text-accent-text">{t('explanation')}</p>
              <MarkdownContent content={c.explanation} language={language} />
            </div>}
          </div>

          <p className="border-t border-border/60 pt-3 text-center text-xs text-muted-foreground">
            {flipped
              ? (language === 'vi' ? 'Chạm vào thẻ để quay lại mặt trước' : 'Tap card to view front')
              : (language === 'vi' ? 'Chạm vào thẻ để lật xem mặt sau' : 'Tap card to reveal answer')}
          </p>
        </Card>

        {failure}

        <div className="flex flex-col gap-3 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:border-t max-lg:border-border max-lg:bg-background/95 max-lg:p-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="ghost" className={cn('rounded-full', touch)} disabled={busy || frozen || index === 0} onClick={() => { go(index - 1); setFlipped(true) }}>
              <ChevronLeft aria-hidden />{t('prevCard')}
            </Button>
            <Button type="button" variant="outline" className={cn('rounded-full px-6 max-lg:h-12', touch)} aria-pressed={flipped} disabled={busy} onClick={() => setFlipped(f => !f)}>
              <RotateCw className="size-4" aria-hidden />{t('flip')}
            </Button>
            <span className="hidden w-24 sm:block" aria-hidden />
          </div>
          {flipped && <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" className={cn('rounded-full border-tone-rose-border bg-tone-rose-bg/40 text-tone-rose-fg hover:bg-tone-rose-bg max-lg:h-12', touch)} disabled={busy || frozen} onClick={() => mark(false)}>
              <X aria-hidden />{t('notYet')}
            </Button>
            <Button type="button" className={cn('rounded-full max-lg:h-12', touch)} disabled={busy || frozen} onClick={() => mark(true)}>
              <Check aria-hidden />{t('remembered')}
            </Button>
          </div>}
        </div>
      </div>
    </main>
  }

  const q = current as QuizQuestion
  const grid = <ol className="grid list-none grid-cols-5 gap-2">{questions.map((item, i) => {
    const done = answered(item.id)
    const active = i === index
    return <li key={item.id}><button type="button" disabled={busy} aria-current={active ? 'step' : undefined} aria-label={t('questionState', { n: i + 1, state: t(done ? 'answered' : 'unanswered') })} onClick={() => go(i)}
      className={cn(
        'flex size-10 w-full cursor-pointer items-center justify-center gap-0.5 rounded-xl border text-sm font-bold transition-all focus-visible:outline-2 focus-visible:outline-ring',
        active ? 'border-primary bg-primary-soft text-accent-text ring-2 ring-primary/35' : done ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg hover:border-primary/45' : 'border-border bg-background text-muted-foreground hover:border-primary/45 hover:text-foreground',
      )}>
      {i + 1}{done && <Check className="size-3" aria-hidden />}</button></li>
  })}</ol>

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-36 lg:pb-12">
    {topBar}
    {dataRouter && <LeaveGuard dirty={dirty} language={language} />}
    <div className="mx-auto grid w-full max-w-7xl items-start gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-8">
      <Card className="gap-5 rounded-2xl border-border bg-card p-5 shadow-2xs sm:p-7 dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 ref={questionHeading} tabIndex={-1} className="inline-flex self-start rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-bold tracking-wide text-accent-text uppercase outline-none">{t('progress', { n: index + 1, total })}</h2>
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            <Keyboard className="size-3.5" aria-hidden />
            {language === 'vi' ? 'Phím 1–4 chọn · ← → chuyển câu' : 'Keys 1–4 pick · ← → navigate'}
          </span>
        </div>

        <div className="text-base leading-relaxed font-medium text-foreground sm:text-lg"><MarkdownContent content={q.content} language={language} /></div>
        {q.codeSnippet && <MarkdownContent content={fenced(q.codeSnippet, q.codeLanguage)} language={language} />}

        <div role="radiogroup" aria-label={t('optionLabel')} className="flex flex-col gap-2.5">{q.options.map((option, i) => {
          const checked = marks[q.id] === i
          return <label key={i} className={cn(
            'group flex min-h-13 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 text-sm transition-all duration-150',
            checked ? 'border-primary bg-primary-soft/80 font-medium shadow-2xs ring-1 ring-primary/30' : 'border-border bg-background/60 hover:border-primary/45 hover:bg-muted/50',
            (busy || frozen) && 'cursor-not-allowed opacity-70',
          )}>
            <input type="radio" name={q.id} className="mt-1 size-4 shrink-0 accent-primary" checked={checked} disabled={busy || frozen} onChange={() => choose(q.id, i)} onClick={() => { if (checked) choose(q.id, null) }} />
            <span className={cn(
              'mt-0.5 inline-flex min-w-7 shrink-0 items-center justify-center rounded-md border px-1.5 py-0.5 text-xs font-bold transition-colors',
              checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground group-hover:border-primary/40 group-hover:text-foreground',
            )}>{letter(i)}.</span>{' '}
            <span className="min-w-0 flex-1 pt-0.5 leading-relaxed text-foreground [overflow-wrap:anywhere]">{option}</span>
          </label>
        })}</div>

        {failure}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:border-t max-lg:border-border max-lg:bg-background/95 max-lg:p-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:backdrop-blur-md">
          <Button type="button" variant="outline" className={cn('rounded-full', touch)} disabled={busy || index === 0} onClick={() => go(index - 1)}><ChevronLeft aria-hidden />{t('prev')}</Button>
          <Button type="button" variant="outline" className={cn('rounded-full lg:hidden', touch)} onClick={() => setListOpen(true)}><ListChecks aria-hidden />{t('questionList')}</Button>
          <Button type="button" variant="outline" className={cn('rounded-full', touch)} disabled={busy || index === total - 1} onClick={() => go(index + 1)}>{t('next')}<ChevronRight aria-hidden /></Button>
          <Button type="button" className={cn('rounded-full px-6 max-lg:w-full lg:ml-auto', touch)} disabled={busy} onClick={askSubmit}>{busy ? t('submitting') : t('submit')}</Button>
        </div>
      </Card>

      <aside aria-label={t('questionList')} className="hidden flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs lg:sticky lg:top-20 lg:flex dark:shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
          <h2 className="text-sm font-bold text-foreground">{t('questionList')}</h2>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">{doneCount}/{total}</span>
        </div>
        {grid}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-tone-green-fg" />{language === 'vi' ? 'Đã làm' : 'Done'}</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-primary" />{language === 'vi' ? 'Đang xem' : 'Current'}</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full border border-border bg-background" />{language === 'vi' ? 'Chưa làm' : 'Pending'}</span>
        </div>
      </aside>
    </div>

    <Sheet open={listOpen} onOpenChange={setListOpen}><SheetContent side="bottom"><SheetHeader><SheetTitle>{t('questionList')}</SheetTitle></SheetHeader><div className="p-4">{grid}</div></SheetContent></Sheet>
    <AlertDialog open={confirming} onOpenChange={setConfirming}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t('confirm', { n: unansweredCount(ids, marks as Record<string, number | null>) })}</AlertDialogTitle></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={touch}>{t('keepGoing')}</AlertDialogCancel>
          <AlertDialogAction className={touch} onClick={() => void submit(marks)}>{t('submitAnyway')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>
}
