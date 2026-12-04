import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, BookOpenCheck, Check, CheckCircle2, EyeOff, HelpCircle, Lightbulb, MessageSquareWarning, MoreHorizontal, RefreshCw, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { cn } from 'cn'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '../../../components/EmptyState'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { UserAvatar } from '../../../components/UserAvatar'
import { fieldLabel } from '../../Author/AuthorBlogsPage'
import { interviewLevelTone, interviewStatusTone } from '../../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import {
  MODERATION_INTERVIEW_NOTE_MAX,
  MODERATION_INTERVIEW_NOTE_REQUIRED,
  interviewErrorText,
  interviewLevelLabel,
  interviewStatusLabel,
  isInterviewStale,
  moderatorInterviewText,
} from '../../../data/interviewI18n'
import { ApiError } from '../../../services/api/client'
import { moderatorInterviewActions, moderatorInterviews } from '../../../services/interviewService'
import type { ModeratorInterviewAction, ModeratorInterviewQuestion } from '../../../types/interview'
import type { Language } from '../../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const crumb = 'pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center'
const ICONS: Record<ModeratorInterviewAction, typeof Check> = {
  APPROVE: Check,
  REQUEST_CHANGES: MessageSquareWarning,
  HIDE: EyeOff,
  RESTORE: RotateCcw,
  REMOVE: Trash2,
}
const VARIANT: Record<ModeratorInterviewAction, 'default' | 'outline' | 'destructive'> = {
  APPROVE: 'default',
  REQUEST_CHANGES: 'outline',
  HIDE: 'outline',
  RESTORE: 'default',
  REMOVE: 'destructive',
}
const isNotFound = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.code === 'INTERVIEW_QUESTION_NOT_FOUND')

export function ModeratorInterviewQuestionDetailPage({ language = 'vi' }: { language?: Language }) {
  const { id = '' } = useParams()
  const t = moderatorInterviewText(language)
  const [detail, setDetail] = useState<ModeratorInterviewQuestion | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<ModeratorInterviewAction | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [busy, setBusy] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setNotFound(false)
    setStale(false)
    moderatorInterviews
      .detail(id)
      .then(result => {
        if (active) setDetail(result)
      })
      .catch(e => {
        if (!active) return
        if (isNotFound(e)) setNotFound(true)
        else setError(interviewErrorText(e, language, t('loadError')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, reloadTick, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const reload = () => {
    setMessage('')
    setReloadTick(x => x + 1)
  }

  const ask = (action: ModeratorInterviewAction) => {
    setMoreOpen(false)
    setPending(action)
    setNote('')
    setNoteError(false)
    setDialogError('')
  }

  const confirm = async () => {
    if (!detail || !pending || busy) return
    const needsNote = (MODERATION_INTERVIEW_NOTE_REQUIRED as readonly string[]).includes(pending)
    const trimmed = note.trim()
    if (needsNote && (!trimmed || trimmed.length > MODERATION_INTERVIEW_NOTE_MAX)) {
      setNoteError(true)
      return
    }
    setBusy(true)
    setDialogError('')
    setMessage('')
    try {
      const updated =
        pending === 'APPROVE' || pending === 'REQUEST_CHANGES'
          ? await moderatorInterviews.review(detail.question.id, { decision: pending, reviewToken: detail.reviewToken, note: trimmed || undefined })
          : await moderatorInterviews.publication(detail.question.id, { action: pending, reviewToken: detail.reviewToken, reason: trimmed || undefined })
      setDetail(updated)
      setStale(false)
      setError('')
      setPending(null)
      setMessage(t(`${pending}_done`))
    } catch (e) {
      if (isInterviewStale(e)) {
        setPending(null)
        setStale(true)
        setError(interviewErrorText(e, language, t('loadError')))
      } else if (isNotFound(e)) {
        setPending(null)
        setDetail(null)
        setNotFound(true)
      } else {
        setDialogError(interviewErrorText(e, language, t('loadError')))
      }
    } finally {
      setBusy(false)
    }
  }

  const fallback = (children: ReactNode) => (
    <main className="tw-page mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
  )

  if (loading && !detail) {
    return fallback(
      <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-4">
        <Skeleton className="h-8 w-3/4 rounded-xl" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>,
    )
  }

  if (notFound) {
    return fallback(
      <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
        <EmptyState
          icon={AlertTriangle}
          title={t('notFound')}
          action={<Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/moderator/interview-questions">{t('toList')}</Link></Button>}
        />
      </Card>,
    )
  }

  if (error && !detail) {
    return fallback(
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-4 text-sm text-danger">
        <span>{error}</span>
        <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={reload}>
          <RefreshCw aria-hidden />
          {t('retry')}
        </Button>
      </div>,
    )
  }

  if (!detail) return null

  const { question: q, author, authorEligible } = detail
  const actions = moderatorInterviewActions(q.status)
  const shown = actions.slice(0, 2)
  const extra = actions.slice(2)
  const ineligible = q.status === 'PENDING' && !authorEligible
  const actionButton = (action: ModeratorInterviewAction) => {
    const Icon = ICONS[action]
    return (
      <Button
        key={action}
        variant={VARIANT[action]}
        className={cn('rounded-xl max-md:flex-1', touch)}
        disabled={busy || stale || (action === 'APPROVE' && !authorEligible)}
        onClick={() => ask(action)}
      >
        <Icon aria-hidden />
        {t(action)}
      </Button>
    )
  }

  return (
    <main className={cn('tw-page flex min-w-0 flex-1 flex-col pb-12', actions.length > 0 && 'max-md:pb-28')}>
      {/* Full-bleed Review Command Header */}
      <header className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <Breadcrumb aria-label={t('backToQueue')}>
            <BreadcrumbList className="m-0 list-none p-0 text-xs">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/moderator/interview-questions" className={crumb}>{t('backToQueue')}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-medium">{q.question}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
                {q.question}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                <Badge tone={interviewStatusTone(q.status)}>{interviewStatusLabel[q.status][language]}</Badge>
                <Badge tone={interviewLevelTone(q.level)}>{interviewLevelLabel[q.level][language]}</Badge>
                <Badge tone="slate">{q.topic.name}</Badge>
                {q.aiAssisted && (
                  <Badge tone="purple">
                    <Sparkles aria-hidden className="size-3" />
                    {t('aiUsed')}
                  </Badge>
                )}
                <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                  <UserAvatar name={author.fullName} url={author.avatarUrl} className="size-6" />
                  {author.fullName}
                  {!authorEligible && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-tone-rose-fg">
                      <AlertTriangle aria-hidden className="size-4" />
                      {t('ineligible')}
                    </span>
                  )}
                </span>
              </div>
            </div>

            {actions.length > 0 && (
              <div
                role="group"
                aria-label={t('actions')}
                className="flex flex-wrap gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:flex-nowrap max-md:border-t max-md:border-border max-md:bg-card/95 max-md:p-3 max-md:backdrop-blur-md"
              >
                {shown.map(actionButton)}
                {extra.length > 0 && (
                  <Popover open={moreOpen} onOpenChange={setMoreOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="icon" aria-label={t('more')} className="min-h-11 min-w-11 rounded-xl">
                        <MoreHorizontal aria-hidden />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-48 rounded-xl p-1">
                      <div className="flex flex-col gap-1">
                        {extra.map(action => {
                          const Icon = ICONS[action]
                          return (
                            <Button
                              key={action}
                              variant="ghost"
                              disabled={busy || stale}
                              className={cn('justify-start rounded-lg', touch, action === 'REMOVE' && 'text-danger')}
                              onClick={() => ask(action)}
                            >
                              <Icon aria-hidden />
                              {t(action)}
                            </Button>
                          )
                        })}
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-7 sm:px-6 lg:px-8">
        {stale && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-amber-border bg-tone-amber-bg px-5 py-3.5 text-sm font-medium text-tone-amber-fg">
            <span>{error}</span>
            <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={reload}>
              <RefreshCw aria-hidden />
              {t('reload')}
            </Button>
          </div>
        )}
        {ineligible && (
          <p className="flex items-center gap-2.5 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-3.5 text-sm font-medium text-tone-rose-fg">
            <AlertTriangle aria-hidden className="size-4 shrink-0" />
            {t('ineligible')}
          </p>
        )}
        {message && (
          <p role="status" className="inline-flex items-center gap-2 rounded-2xl border border-tone-green-border bg-tone-green-bg px-5 py-3.5 text-sm font-medium text-tone-green-fg">
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            {message}
          </p>
        )}
        {q.moderationNote && (
          <div className="rounded-2xl border border-tone-sky-border bg-tone-sky-bg px-5 py-3.5 text-sm text-tone-sky-fg">
            <span className="font-bold">{t('previousNote')}:</span>{' '}
            <span className="whitespace-pre-line [overflow-wrap:anywhere]">“{q.moderationNote}”</span>
          </div>
        )}

        {/* Structured Review Sections */}
        <Card className="gap-3.5 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-border/80 pb-3">
            <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-accent-text">
              <HelpCircle className="size-3.5" />
            </span>
            <h2 className="text-sm font-bold tracking-tight text-foreground">{t('questionSection')}</h2>
          </div>
          <MarkdownContent content={q.question} language={language} />
        </Card>

        <Card className="gap-3.5 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-border/80 pb-3">
            <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-tone-amber-bg text-tone-amber-fg">
              <Lightbulb className="size-3.5" />
            </span>
            <h2 className="text-sm font-bold tracking-tight text-foreground">{t('hintSection')}</h2>
          </div>
          {q.hint?.trim() ? (
            <div className="rounded-xl border border-border/70 bg-background/60 p-4 dark:bg-background/40">
              <MarkdownContent content={q.hint} language={language} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('noHint')}</p>
          )}
        </Card>

        <Card className="gap-3.5 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-border/80 pb-3">
            <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-tone-green-bg text-tone-green-fg">
              <BookOpenCheck className="size-3.5" />
            </span>
            <h2 className="text-sm font-bold tracking-tight text-foreground">{t('sampleAnswerSection')}</h2>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/60 p-4 dark:bg-background/40">
            <MarkdownContent content={q.sampleAnswer} language={language} />
          </div>
        </Card>
      </div>

      <AlertDialog open={pending !== null} onOpenChange={open => { if (!open && !busy) setPending(null) }}>
        {pending && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t(`${pending}_title`)}</AlertDialogTitle>
              <AlertDialogDescription className="[overflow-wrap:anywhere]">{t(`${pending}_text`)}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="interview-moderation-note" className={fieldLabel}>
                {t((MODERATION_INTERVIEW_NOTE_REQUIRED as readonly string[]).includes(pending) ? 'reasonRequired' : 'noteOptional')}
              </Label>
              <Textarea
                id="interview-moderation-note"
                rows={4}
                maxLength={MODERATION_INTERVIEW_NOTE_MAX}
                className="max-h-48 overflow-y-auto rounded-lg bg-background/70"
                value={note}
                aria-invalid={noteError && !note.trim()}
                aria-describedby="interview-moderation-note-hint"
                onChange={e => {
                  setNote(e.target.value)
                  setNoteError(false)
                }}
              />
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                <p id="interview-moderation-note-hint" className="font-medium text-danger">
                  {noteError && !note.trim() ? t('noteMissing') : ''}
                </p>
                <span className="text-muted-foreground tabular-nums">{note.length.toLocaleString('vi-VN')}/1.000</span>
              </div>
            </div>
            {dialogError && (
              <div role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">
                {dialogError}
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel className={touch} disabled={busy}>{t('cancel')}</AlertDialogCancel>
              <Button
                variant={VARIANT[pending] === 'outline' ? 'default' : VARIANT[pending]}
                className={touch}
                disabled={busy}
                onClick={() => void confirm()}
              >
                {t(pending)}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </main>
  )
}
