import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, CheckCircle2, ChevronRight, CircleAlert, Eraser, Eye, EyeOff, Lightbulb, Lock, RefreshCw, Sparkles } from 'lucide-react'
import { cn } from 'cn'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { MarkdownContent } from '../../components/MarkdownContent'
import { interviewLevelTone } from '../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import { fieldLabel } from '../Author/AuthorBlogsPage'
import {
  interviewLevelLabel,
  interviewVerdictLabel,
  learnerInterviewErrorKind,
  learnerInterviewErrorText,
  learnerInterviewText,
} from '../../data/interviewI18n'
import { publicInterviews, validateFeedbackAnswer } from '../../services/interviewService'
import type { AiQuota } from '../../types/aiAssist'
import type { InterviewAnswerResponse, InterviewFeedback, InterviewVerdict, InterviewViewerState, PublishedInterviewQuestion } from '../../types/interview'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

const VERDICT_TONE: Record<InterviewVerdict, BadgeTone> = {
  GOOD: 'green',
  PARTIAL: 'amber',
  OFF_TRACK: 'rose',
}

const quotaOfError = (e: unknown) => (e as { quota?: AiQuota | null })?.quota ?? null

export function InterviewDetailPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const { id = '' } = useParams()
  const t = learnerInterviewText(language)

  const [item, setItem] = useState<PublishedInterviewQuestion | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'error'>('loading')
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)

  useEffect(() => {
    let live = true
    setState('loading')
    setError('')
    publicInterviews
      .detail(id)
      .then(result => {
        if (!live) return
        setItem(result)
        setState('ready')
      })
      .catch(e => {
        if (!live) return
        setState(learnerInterviewErrorKind(e) === 'gone' ? 'gone' : 'error')
        setError(learnerInterviewErrorText(e, language, t('loadError')))
      })
    return () => {
      live = false
    }
  }, [id, run, language, authenticated]) // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: ReactNode) => (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 pb-20 sm:px-6 lg:px-8">{body}</main>
  )

  if (state === 'loading') {
    return frame(
      <div role="status" aria-label={t('loading')} className="flex flex-col gap-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>,
    )
  }

  if (state === 'gone') {
    return frame(
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
        <p className="text-base font-bold">{t('gone')}</p>
        <Button asChild variant="outline" className={cn('rounded-full', touch)}>
          <Link to="/interview">{t('toList')}</Link>
        </Button>
      </div>,
    )
  }

  if (state === 'error' || !item) {
    return frame(
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
        <span>{error}</span>
        <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}>
          <RefreshCw aria-hidden />
          {t('retry')}
        </Button>
      </div>,
    )
  }

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-20">
      <section className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-8">
          <nav aria-label={t('back')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <Link
              to="/interview"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors pointer-coarse:min-h-11 hover:border-primary/40 hover:text-foreground"
            >
              <ArrowLeft aria-hidden className="size-3.5" />
              {t('back')}
            </Link>
            <ChevronRight aria-hidden className="size-4" />
            <Link
              to={`/interview/topics/${item.topic.id}?q=${item.id}`}
              className="inline-flex items-center rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-text transition-colors pointer-coarse:min-h-11 hover:opacity-90"
            >
              {item.topic.name}
            </Link>
          </nav>

          <Link
            to={`/interview/topics/${item.topic.id}?q=${item.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-card/90 px-3.5 py-1.5 text-xs font-semibold text-accent-text transition-colors hover:bg-primary-soft"
          >
            {language === 'vi' ? 'Mở không gian học chủ đề này' : 'Open topic workspace'}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <InterviewQuestionBody
          key={item.id}
          item={item}
          language={language}
          authenticated={authenticated}
          returnTo={`/interview/${item.id}`}
          onGone={() => setState('gone')}
        />
      </div>
    </main>
  )
}

/** The question being studied: hint, sample answer, marks and AI feedback. Remount with `key={item.id}` to reset. */
export function InterviewQuestionBody({
  item,
  language,
  authenticated,
  returnTo,
  onGone,
  onViewerChange,
  toolbar,
}: {
  item: PublishedInterviewQuestion
  language: Language
  authenticated: boolean
  returnTo: string
  onGone: () => void
  onViewerChange?: (viewer: InterviewViewerState) => void
  toolbar?: ReactNode
}) {
  const t = learnerInterviewText(language)
  const navigate = useNavigate()
  const initial = item.viewer

  // Viewer mark state (optimistic with rollback)
  const [reviewed, setReviewed] = useState(initial?.reviewed ?? false)
  const [saved, setSaved] = useState(initial?.saved ?? false)
  const [markError, setMarkError] = useState('')
  const reviewedConfirmed = useRef(initial?.reviewed ?? false)
  const savedConfirmed = useRef(initial?.saved ?? false)

  // Lazy /answer state (fetched once on first click of either Show hint or Show sample answer)
  const [answerData, setAnswerData] = useState<InterviewAnswerResponse | null>(null)
  const [answerLoading, setAnswerLoading] = useState(false)
  const [answerError, setAnswerError] = useState('')
  const [hintOpen, setHintOpen] = useState(false)
  const [sampleOpen, setSampleOpen] = useState(false)
  const pendingReveal = useRef<'hint' | 'sample'>('sample')

  // Practice & AI feedback state
  const [userAnswer, setUserAnswer] = useState('')
  const [answerValidationError, setAnswerValidationError] = useState('')
  const [quota, setQuota] = useState<AiQuota | null>(null)
  const [feedbackBusy, setFeedbackBusy] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')
  const [feedbackRetryable, setFeedbackRetryable] = useState(false)
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null)

  useEffect(() => {
    if (!authenticated) return
    let live = true
    publicInterviews
      .feedbackQuota()
      .then(q => {
        if (live) setQuota(q)
      })
      .catch(() => {
        // Temporary 503 on quota fetch: hide remaining count and leave button enabled
        if (live) setQuota(null)
      })
    return () => {
      live = false
    }
  }, [authenticated])

  const fetchAnswerIfNeeded = async (target: 'hint' | 'sample') => {
    pendingReveal.current = target
    if (answerData) {
      if (target === 'hint') setHintOpen(v => !v)
      else setSampleOpen(v => !v)
      return
    }
    if (answerLoading) return
    setAnswerLoading(true)
    setAnswerError('')
    try {
      const loaded = await publicInterviews.answer(item.id)
      setAnswerData(loaded)
      if (target === 'hint') setHintOpen(true)
      else setSampleOpen(true)
    } catch (e) {
      if (learnerInterviewErrorKind(e) === 'login') {
        navigate('/login', { state: { returnTo } })
        return
      }
      if (learnerInterviewErrorKind(e) === 'gone') {
        onGone()
        return
      }
      setAnswerError(learnerInterviewErrorText(e, language, t('loadError')))
    } finally {
      setAnswerLoading(false)
    }
  }

  const toggleReviewed = async () => {
    const next = !reviewed
    setReviewed(next)
    setMarkError('')
    try {
      const res = await publicInterviews.mark(item.id, { reviewed: next })
      reviewedConfirmed.current = res.reviewed
      setReviewed(res.reviewed)
      onViewerChange?.(res)
    } catch (e) {
      setReviewed(reviewedConfirmed.current)
      setMarkError(learnerInterviewErrorText(e, language, t('loadError')))
    }
  }

  const toggleSaved = async () => {
    const next = !saved
    setSaved(next)
    setMarkError('')
    try {
      const res = await publicInterviews.mark(item.id, { saved: next })
      savedConfirmed.current = res.saved
      setSaved(res.saved)
      onViewerChange?.(res)
    } catch (e) {
      setSaved(savedConfirmed.current)
      setMarkError(learnerInterviewErrorText(e, language, t('loadError')))
    }
  }

  const quotaOut = quota !== null && quota.remaining <= 0

  const submitFeedback = async () => {
    if (feedbackBusy || quotaOut) return
    const errKey = validateFeedbackAnswer(userAnswer)
    if (errKey) {
      setAnswerValidationError(t(errKey))
      return
    }
    setAnswerValidationError('')
    setFeedbackBusy(true)
    setFeedbackError('')
    setFeedbackRetryable(false)
    try {
      const { feedback: res, quota: nextQuota } = await publicInterviews.feedback(item.id, userAnswer)
      if (nextQuota) setQuota(nextQuota)
      setFeedback(res)
    } catch (e) {
      const errQuota = quotaOfError(e)
      if (errQuota) setQuota(errQuota)
      const kind = learnerInterviewErrorKind(e)
      if (kind === 'login') {
        navigate('/login', { state: { returnTo } })
        return
      }
      if (kind === 'gone') {
        onGone()
        return
      }
      if (kind === 'quota') {
        setQuota(old => ({ limit: old?.limit ?? null, remaining: 0 }))
      }
      setFeedbackError(learnerInterviewErrorText(e, language, t('loadError')))
      setFeedbackRetryable(kind === 'retry' || kind === 'busy')
    } finally {
      setFeedbackBusy(false)
    }
  }

  return (
    <>
      <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 shadow-2xs dark:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-muted/25 px-6 py-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            {toolbar}
            <Badge tone={interviewLevelTone(item.level)} className="font-semibold">{interviewLevelLabel[item.level][language]}</Badge>
            <Badge variant="secondary" className="font-medium text-muted-foreground">{item.topic.name}</Badge>
            {authenticated && reviewed && (
              <Badge tone="green" className="font-semibold">
                <CheckCircle2 aria-hidden className="size-3.5" />
                {t('reviewed')}
              </Badge>
            )}
          </div>
          <span className="text-xs font-medium text-muted-foreground">{t('by', { name: item.author.fullName })}</span>
          <h1 className="sr-only">{t('heading')}</h1>
        </header>

        <div className="px-6 py-6 text-base leading-relaxed text-foreground sm:px-8 sm:py-7 sm:text-lg [overflow-wrap:anywhere]">
          <MarkdownContent content={item.question} language={language} />
        </div>

        <div className="flex flex-col gap-4 border-t border-border/70 bg-background/40 px-6 py-5 sm:px-8">
          {!authenticated ? (
            <div className="tv-hero-wash flex flex-col items-start justify-between gap-4 rounded-xl border border-primary-soft-border p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex items-center gap-3">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
                  <Lock className="size-4" />
                </span>
                <p className="text-sm font-medium text-foreground">{t('guestPrompt')}</p>
              </div>
              <Button
                type="button"
                className={cn('rounded-full px-5', touch)}
                onClick={() => navigate('/login', { state: { returnTo } })}
              >
                {t('signIn')}
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {item.hasHint && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'rounded-full px-4 transition-colors',
                      hintOpen && 'border-tone-amber-border bg-tone-amber-bg text-tone-amber-fg hover:bg-tone-amber-bg/90',
                      touch,
                    )}
                    disabled={answerLoading}
                    aria-expanded={hintOpen}
                    onClick={() => void fetchAnswerIfNeeded('hint')}
                  >
                    <Lightbulb aria-hidden />
                    {hintOpen ? t('hideHint') : t('showHint')}
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(
                    'rounded-full px-4 transition-colors',
                    sampleOpen && 'border-primary-soft-border bg-primary-soft text-accent-text hover:bg-primary-soft/90',
                    touch,
                  )}
                  disabled={answerLoading}
                  aria-expanded={sampleOpen}
                  onClick={() => void fetchAnswerIfNeeded('sample')}
                >
                  {sampleOpen ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                  {sampleOpen ? t('hideSampleAnswer') : t('showSampleAnswer')}
                </Button>

                <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'rounded-full px-4 transition-colors',
                      reviewed && 'border-tone-green-border bg-tone-green-bg font-semibold text-tone-green-fg hover:bg-tone-green-bg/90',
                      touch,
                    )}
                    aria-pressed={reviewed}
                    onClick={() => void toggleReviewed()}
                  >
                    <CheckCircle2 aria-hidden />
                    {reviewed ? t('reviewed') : t('markReviewed')}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'rounded-full px-4 transition-colors',
                      saved && 'border-primary-soft-border bg-primary-soft font-semibold text-accent-text hover:bg-primary-soft/90',
                      touch,
                    )}
                    aria-pressed={saved}
                    onClick={() => void toggleSaved()}
                  >
                    <Bookmark aria-hidden className={saved ? 'fill-current' : undefined} />
                    {saved ? t('saved') : t('save')}
                  </Button>
                </div>
              </div>

              {markError && (
                <p role="alert" className="text-xs text-danger">{markError}</p>
              )}

              {answerError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
                  <span>{answerError}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={cn('rounded-full', touch)}
                    onClick={() => void fetchAnswerIfNeeded(pendingReveal.current)}
                  >
                    <RefreshCw aria-hidden />
                    {t('retry')}
                  </Button>
                </div>
              )}

              {hintOpen && answerData?.hint && (
                <section aria-label={t('hintHeading')} className="tv-page-enter flex flex-col gap-2.5 rounded-xl border border-tone-amber-border/70 border-l-4 border-l-tone-amber-fg bg-tone-amber-bg/30 p-5">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-tone-amber-fg">
                    <Lightbulb aria-hidden className="size-4" />
                    {t('hintHeading')}
                  </h2>
                  <div className="text-sm leading-relaxed text-foreground">
                    <MarkdownContent content={answerData.hint} language={language} />
                  </div>
                </section>
              )}

              {sampleOpen && answerData && (
                <section aria-label={t('sampleAnswerHeading')} className="tv-page-enter flex flex-col gap-2.5 rounded-xl border border-border border-l-4 border-l-primary bg-card p-5 shadow-2xs dark:shadow-none">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-accent-text">
                    <CheckCircle2 aria-hidden className="size-4" />
                    {t('sampleAnswerHeading')}
                  </h2>
                  <div className="text-sm leading-relaxed text-foreground sm:text-base">
                    <MarkdownContent content={answerData.sampleAnswer} language={language} />
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </Card>

      {authenticated && (
        <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 shadow-2xs dark:shadow-none">
          <div className="tv-hero-wash flex flex-wrap items-start gap-3.5 border-b border-border px-6 py-5 sm:px-8">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
              <Sparkles className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold tracking-tight text-foreground">{t('practiceHeading')}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{t('practiceHelper')}</p>
            </div>
          </div>

          <div className="flex flex-col gap-5 px-6 py-6 sm:px-8">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="iv-practice-answer" className={fieldLabel}>{t('answerLabel')}</Label>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">{userAnswer.trim().length}/4.000</span>
              </div>
              <Textarea
                id="iv-practice-answer"
                rows={6}
                disabled={feedbackBusy}
                placeholder={t('answerPlaceholder')}
                value={userAnswer}
                aria-invalid={Boolean(answerValidationError)}
                className="min-h-36 rounded-xl bg-background text-sm leading-relaxed"
                onChange={e => {
                  setUserAnswer(e.target.value)
                  if (answerValidationError) setAnswerValidationError('')
                }}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !feedbackBusy && !quotaOut) {
                    e.preventDefault()
                    void submitFeedback()
                  }
                }}
              />
              {answerValidationError && (
                <p role="alert" className="text-xs text-danger">{answerValidationError}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {quota !== null && (
                  <p className={cn(
                    'inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium',
                    quotaOut ? 'border-tone-rose-border bg-tone-rose-bg text-tone-rose-fg' : 'border-border bg-background text-muted-foreground',
                  )}>
                    {quotaOut ? t('quotaOut') : t('quotaLeft', { remaining: quota.remaining, limit: quota.limit ?? '—' })}
                  </p>
                )}
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {language === 'vi' ? 'Ctrl + Enter để gửi nhanh' : 'Ctrl + Enter to submit'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {userAnswer.trim().length > 0 && !feedbackBusy && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn('rounded-full text-muted-foreground hover:text-foreground', touch)}
                    onClick={() => { setUserAnswer(''); setAnswerValidationError('') }}
                  >
                    <Eraser aria-hidden className="size-3.5" />
                    {language === 'vi' ? 'Xóa nháp' : 'Clear'}
                  </Button>
                )}
                <Button
                  type="button"
                  className={cn('rounded-full px-6', touch)}
                  disabled={feedbackBusy || quotaOut}
                  onClick={() => void submitFeedback()}
                >
                  <Sparkles aria-hidden className={feedbackBusy ? 'motion-safe:animate-pulse' : undefined} />
                  {feedbackBusy ? t('reviewing') : t('getFeedback')}
                </Button>
              </div>
            </div>

            {feedbackError && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
                <span>{feedbackError}</span>
                {feedbackRetryable && (
                  <Button type="button" size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={() => void submitFeedback()}>
                    <RefreshCw aria-hidden />
                    {t('retry')}
                  </Button>
                )}
              </div>
            )}

            {feedback && (
              <section aria-label={interviewVerdictLabel[feedback.verdict][language]} className="tv-page-enter flex flex-col gap-5 rounded-2xl border border-border bg-background/70 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Badge tone={VERDICT_TONE[feedback.verdict]} className="rounded-full px-3.5 py-1 text-xs font-bold">
                      {interviewVerdictLabel[feedback.verdict][language]}
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground">
                      {language === 'vi' ? 'Đánh giá chi tiết từ trợ lý AI' : 'Detailed AI evaluation'}
                    </span>
                  </div>
                </div>

                {(feedback.strengths.length > 0 || feedback.missing.length > 0) && (
                  <div className={cn('grid gap-4', feedback.strengths.length > 0 && feedback.missing.length > 0 && 'md:grid-cols-2')}>
                    {feedback.strengths.length > 0 && (
                      <div className="flex flex-col gap-2 rounded-xl border border-tone-green-border/70 bg-tone-green-bg/25 p-4">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-tone-green-fg">
                          <CheckCircle2 aria-hidden className="size-4 shrink-0" />
                          {t('strengths')}
                        </h3>
                        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
                          {feedback.strengths.map((point, idx) => (
                            <li key={idx} className="[overflow-wrap:anywhere]">{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {feedback.missing.length > 0 && (
                      <div className="flex flex-col gap-2 rounded-xl border border-tone-amber-border/70 bg-tone-amber-bg/25 p-4">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-tone-amber-fg">
                          <CircleAlert aria-hidden className="size-4 shrink-0" />
                          {t('missing')}
                        </h3>
                        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
                          {feedback.missing.map((point, idx) => (
                            <li key={idx} className="[overflow-wrap:anywhere]">{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-1.5 rounded-xl border border-border border-l-4 border-l-primary bg-card p-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                    <Sparkles aria-hidden className="size-4 shrink-0 text-accent-text" />
                    {t('advice')}
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]">{feedback.advice}</p>
                </div>

                <p className="flex items-center gap-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                  <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
                  <span>{t('aiDisclaimer')}</span>
                </p>
              </section>
            )}
          </div>
        </Card>
      )}
    </>
  )
}
