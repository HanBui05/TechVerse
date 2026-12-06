import { BackLink } from '@/components/BackLink'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, Ban, CheckCircle2, CircleCheck, Code2, EyeOff, Layers, Lightbulb, ListChecks, MoreHorizontal, PencilLine, RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { useIsMobile } from '@/hooks/use-mobile'
import { EmptyState } from '../../../components/EmptyState'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { UserAvatar } from '../../../components/UserAvatar'
import { ApiError } from '../../../services/api/client'
import { difficultyLabel, isExerciseStale, moderatorExerciseErrorText, moderatorExerciseText, statusLabel, typeLabel } from '../../../data/exerciseI18n'
import { MODERATION_NOTE_MAX, MODERATION_NOTE_REQUIRED, fenced, moderatorExerciseActions, moderatorExercises } from '../../../services/exerciseService'
import type { ExerciseModeration, ModeratorExerciseDetail } from '../../../types/exercises'
import type { Language } from '../../../types/preferences'
import { fieldLabel } from '../../Author/AuthorBlogsPage'
import { exerciseTone } from '../../Author/Exercises/AuthorExercisesPage'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const crumb = 'pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center'
const ICONS: Record<ExerciseModeration, typeof CheckCircle2> = { APPROVE: CheckCircle2, REQUEST_CHANGES: PencilLine, HIDE: EyeOff, RESTORE: RotateCcw, REMOVE: Ban }
const VARIANT: Record<ExerciseModeration, 'default' | 'outline' | 'destructive'> = { APPROVE: 'default', REQUEST_CHANGES: 'outline', HIDE: 'outline', RESTORE: 'default', REMOVE: 'destructive' }

export function ModeratorExerciseDetailPage({ language = 'vi' }: { language?: Language } = {}) {
  const { id = '' } = useParams()
  const t = moderatorExerciseText(language)
  const mobile = useIsMobile()
  const [detail, setDetail] = useState<ModeratorExerciseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<ExerciseModeration | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState(false)
  const [dialogError, setDialogError] = useState('')
  // A stale token or state locks every write until the set is reloaded (wireframe 5).
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [qFilter, setQFilter] = useState<'all' | 'code' | 'noExplain'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)
    try {
      setDetail(await moderatorExercises.detail(id))
      setStale(false)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true)
      else setError(moderatorExerciseErrorText(e, language, t('loadError')))
    } finally {
      setLoading(false)
    }
  }, [id, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])

  const ask = (action: ExerciseModeration) => {
    setMoreOpen(false)
    setPending(action)
    setNote('')
    setNoteError(false)
    setDialogError('')
    setMessage('')
  }
  // Never retried automatically: a review that failed may already have been applied by someone else.
  const confirm = async () => {
    if (!detail || !pending || busy) return
    if (MODERATION_NOTE_REQUIRED.includes(pending) && !note.trim()) { setNoteError(true); return }
    setBusy(true)
    setDialogError('')
    try {
      const updated = pending === 'APPROVE' || pending === 'REQUEST_CHANGES'
        ? await moderatorExercises.review(detail.set.id, pending, detail.reviewToken, note)
        : await moderatorExercises.publication(detail.set.id, pending, detail.reviewToken, note)
      setDetail(updated)
      setMessage(t(`${pending}_done`))
      setPending(null)
    } catch (e) {
      // The author withdrew the set meanwhile: it is no longer visible to moderators.
      if (e instanceof ApiError && e.status === 404) {
        setPending(null)
        setDetail(null)
        setNotFound(true)
      } else if (isExerciseStale(e)) {
        setPending(null)
        setStale(true)
        setError(e instanceof ApiError && e.code === 'EXERCISE_STATE_INVALID' ? t('stateInvalid') : t('staleBanner'))
      } else {
        setDialogError(moderatorExerciseErrorText(e, language, t('loadError')))
      }
    } finally {
      setBusy(false)
    }
  }
  // Drop the old set (and its token) first, so a failed reload shows its error instead of the old actions.
  const reload = () => { setPending(null); setDetail(null); setError(''); void load() }

  const fallback = (body: React.ReactNode) => (
    <main className="tw-page mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">{body}</main>
  )
  if (!detail) {
    if (loading) {
      return fallback(
        <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-4">
          <Skeleton className="h-4 w-60" />
          <Skeleton className="h-9 w-2/3 rounded-xl" />
          <Skeleton className="h-6 w-80 max-w-full" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>,
      )
    }
    if (notFound) {
      return fallback(
        <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
          <EmptyState icon={AlertTriangle} title={t('notFound')} action={<Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/moderator/exercises">{t('toList')}</Link></Button>} />
        </Card>,
      )
    }
    return fallback(
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-4 text-sm text-danger">
        <span>{error}</span>
        <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={() => void load()}>
          <RefreshCw />
          {t('retry')}
        </Button>
      </div>,
    )
  }

  const { set, author, authorEligible } = detail
  const card = set.type === 'FLASHCARD'
  const actions = moderatorExerciseActions(set.status)
  const ineligible = set.status === 'PENDING' && !authorEligible
  const [shown, extra] = mobile ? [actions.slice(0, 2), actions.slice(2)] : [actions, []]
  const actionButton = (action: ExerciseModeration) => {
    const Icon = ICONS[action]
    return (
      <Button
        key={action}
        variant={VARIANT[action]}
        className={cn('rounded-xl max-md:min-h-11 max-md:flex-1', touch)}
        disabled={busy || stale || (action === 'APPROVE' && ineligible)}
        onClick={() => ask(action)}
      >
        <Icon />
        {t(action)}
      </Button>
    )
  }
  const markdown = (text: string | null) => <div className="min-w-0"><MarkdownContent content={text ?? ''} imageAllowed={() => false} imagePlaceholder="" /></div>
  const withCodeCount = set.questions.filter(q => Boolean(q.codeSnippet)).length
  const noExplainCount = set.questions.filter(q => !q.explanation?.trim()).length
  const indexedQuestions = set.questions.map((q, index) => ({ q, index })).filter(({ q }) =>
    qFilter === 'code' ? Boolean(q.codeSnippet) : qFilter === 'noExplain' ? !q.explanation?.trim() : true,
  )
  const jumpToQuestion = (index: number) => {
    setQFilter('all')
    requestAnimationFrame(() => {
      document.getElementById(`mod-ex-q-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <main className={cn('tw-page flex min-w-0 flex-1 flex-col pb-12', actions.length > 0 && 'max-md:pb-28')}>
      {/* Sticky Full-bleed Review Command Header */}
      <header className="tv-hero-wash sticky top-16 z-10 w-full border-b border-border backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <BackLink to="/moderator/exercises" language={language} />
          <Breadcrumb aria-label={t('breadcrumb')}>
            <BreadcrumbList className="m-0 list-none p-0 text-xs">
              <BreadcrumbItem><BreadcrumbLink asChild><Link to="/moderator" className={crumb}>{t('moderator')}</Link></BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink asChild><Link to="/moderator/exercises" className={crumb}>{t('back')}</Link></BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="truncate font-medium">{set.title}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
                {set.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <Badge tone={exerciseTone(set.status)}>{statusLabel[set.status][language]}</Badge>
                <Badge tone="slate">{typeLabel[set.type][language]}</Badge>
                <Badge tone="slate">{difficultyLabel[set.difficulty][language]}</Badge>
                <Badge tone="slate">{set.topic.name}</Badge>
                {set.aiAssisted && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text">
                    <Sparkles aria-hidden className="size-3" />
                    {t('aiUsed')}
                  </span>
                )}
                <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground lg:hidden">
                  <UserAvatar name={author.fullName} url={author.avatarUrl} className="size-5" />
                  {author.fullName}
                  {!authorEligible && (
                    <span className="inline-flex items-center gap-1 font-semibold text-tone-rose-fg">
                      <AlertTriangle aria-hidden className="size-3.5" />
                      {t('ineligible')}
                    </span>
                  )}
                </span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">{t(card ? 'cards' : 'questions', { n: set.questions.length })}</span>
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
                        <MoreHorizontal />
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
                              <Icon />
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

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        {stale && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-amber-border bg-tone-amber-bg px-5 py-3.5 text-sm font-medium text-tone-amber-fg">
            <span>{error}</span>
            <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={reload}>
              <RefreshCw />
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
        {set.moderationNote && (
          <div className="rounded-2xl border border-tone-amber-border bg-tone-amber-bg/60 px-5 py-3.5 text-sm text-tone-amber-fg">
            <span className="font-bold">{t('previousNote')}:</span>{' '}
            <span className="whitespace-pre-line [overflow-wrap:anywhere]">“{set.moderationNote}”</span>
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-5">
            {set.description.trim() && (
              <Card className="gap-2 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none">
                <span className={fieldLabel}>{language === 'vi' ? 'Mô tả bộ bài tập' : 'Set description'}</span>
                <div className="min-w-0 text-sm leading-relaxed">{markdown(set.description)}</div>
              </Card>
            )}

            {set.questions.length > 0 && (withCodeCount > 0 || noExplainCount > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant={qFilter === 'all' ? 'default' : 'outline'} className={`h-8 rounded-full px-3.5 text-xs ${touch}`} onClick={() => setQFilter('all')}>
                  {language === 'vi' ? `Tất cả (${set.questions.length})` : `All (${set.questions.length})`}
                </Button>
                {withCodeCount > 0 && (
                  <Button type="button" size="sm" variant={qFilter === 'code' ? 'default' : 'outline'} className={`h-8 rounded-full px-3.5 text-xs ${touch}`} onClick={() => setQFilter('code')}>
                    <Code2 className="size-3.5" />
                    {language === 'vi' ? `Có mã nguồn (${withCodeCount})` : `With code (${withCodeCount})`}
                  </Button>
                )}
                {noExplainCount > 0 && (
                  <Button type="button" size="sm" variant={qFilter === 'noExplain' ? 'default' : 'outline'} className={`h-8 rounded-full px-3.5 text-xs ${touch}`} onClick={() => setQFilter('noExplain')}>
                    {language === 'vi' ? `Chưa có giải thích (${noExplainCount})` : `No explanation (${noExplainCount})`}
                  </Button>
                )}
              </div>
            )}

            {set.questions.length === 0 ? (
              <Card className="rounded-2xl border border-border bg-card p-8 text-center shadow-2xs dark:shadow-none">
                <p className="text-sm text-muted-foreground">{t('noQuestions')}</p>
              </Card>
            ) : (
              <ol className="m-0 flex list-none flex-col gap-4 p-0">
                {indexedQuestions.map(({ q, index }) => (
                  <li key={q.id} id={`mod-ex-q-${index}`} className="scroll-mt-28">
                    <Card className="gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
                        <div className="flex items-center gap-2.5">
                          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary-soft-border bg-primary-soft text-xs font-extrabold text-accent-text tabular-nums">
                            {index + 1}
                          </span>
                          <h2 className="text-base font-bold tracking-tight text-foreground">{t(card ? 'cardN' : 'questionN', { n: index + 1 })}</h2>
                        </div>
                        {q.codeSnippet && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            <Code2 aria-hidden className="size-3" />
                            {q.codeLanguage || 'Code'}
                          </span>
                        )}
                      </div>

                      {card ? (
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
                            <span className={fieldLabel}>{t('front')}</span>
                            {markdown(q.front)}
                          </div>
                          <div className="flex flex-col gap-2 rounded-xl border border-tone-green-border/70 bg-tone-green-bg/20 p-4">
                            <span className={fieldLabel}>{t('backFace')}</span>
                            {markdown(q.back)}
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 text-sm leading-relaxed sm:text-base">{markdown(q.content)}</div>
                          {q.codeSnippet && <div className="min-w-0">{markdown(fenced(q.codeSnippet, q.codeLanguage))}</div>}
                          <ul className="m-0 flex list-none flex-col gap-2 p-0">
                            {(q.options ?? []).map((option, i) => (
                              <li
                                key={i}
                                className={cn(
                                  'flex flex-wrap items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm [overflow-wrap:anywhere]',
                                  i === q.correctIndex
                                    ? 'border-tone-green-border bg-tone-green-bg font-medium text-tone-green-fg'
                                    : 'border-border bg-background/60 text-foreground dark:bg-background/40',
                                )}
                              >
                                <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold', i === q.correctIndex ? 'bg-card/80 text-tone-green-fg' : 'bg-muted text-muted-foreground')}>{String.fromCharCode(65 + i)}</span>
                                <span className="min-w-0 flex-1">{option}</span>
                                {i === q.correctIndex && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-card/80 px-2.5 py-0.5 text-xs font-bold">
                                    <CircleCheck aria-hidden className="size-3.5" />
                                    {t('correctAnswer')}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}

                      {q.explanation?.trim() && (
                        <div className="flex flex-col gap-1.5 rounded-xl border border-border/80 bg-muted/35 p-4">
                          <span className={cn(fieldLabel, 'inline-flex items-center gap-1.5')}>
                            <Lightbulb aria-hidden className="size-3.5 text-accent-text" />
                            {t('explanation')}
                          </span>
                          {markdown(q.explanation)}
                        </div>
                      )}
                    </Card>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <aside className="hidden flex-col gap-4 lg:sticky lg:top-44 lg:flex">
            <Card className="gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs dark:shadow-none">
              <div className="flex items-center gap-3 border-b border-border/80 pb-4">
                <UserAvatar name={author.fullName} url={author.avatarUrl} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">{author.fullName}</p>
                  <p className={cn('text-xs font-medium', authorEligible ? 'text-tone-green-fg' : 'text-tone-rose-fg')}>
                    {authorEligible ? (language === 'vi' ? 'Tác giả đủ điều kiện' : 'Eligible author') : t('ineligible')}
                  </p>
                </div>
              </div>
              <dl className="m-0 grid grid-cols-2 gap-3 text-xs">
                <div className="flex flex-col gap-0.5 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                  <dt className="text-muted-foreground">{language === 'vi' ? 'Định dạng' : 'Format'}</dt>
                  <dd className="m-0 inline-flex items-center gap-1 font-semibold text-foreground">{card ? <Layers aria-hidden className="size-3.5 text-accent-text" /> : <ListChecks aria-hidden className="size-3.5 text-accent-text" />}{typeLabel[set.type][language]}</dd>
                </div>
                <div className="flex flex-col gap-0.5 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                  <dt className="text-muted-foreground">{language === 'vi' ? 'Độ khó' : 'Difficulty'}</dt>
                  <dd className="m-0 font-semibold text-foreground">{difficultyLabel[set.difficulty][language]}</dd>
                </div>
                <div className="flex flex-col gap-0.5 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                  <dt className="text-muted-foreground">{language === 'vi' ? 'Số lượng' : 'Total'}</dt>
                  <dd className="m-0 font-semibold tabular-nums text-foreground">{t(card ? 'cards' : 'questions', { n: set.questions.length })}</dd>
                </div>
                <div className="flex flex-col gap-0.5 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                  <dt className="text-muted-foreground">{language === 'vi' ? 'Chủ đề' : 'Topic'}</dt>
                  <dd className="m-0 truncate font-semibold text-foreground">{set.topic.name}</dd>
                </div>
              </dl>
            </Card>

            {set.questions.length > 0 && (
              <Card className="gap-3 rounded-2xl border border-border bg-card p-5 shadow-2xs dark:shadow-none">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[.05em] text-foreground">{language === 'vi' ? 'Đi nhanh tới câu' : 'Jump to question'}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{set.questions.length}</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {set.questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => jumpToQuestion(idx)}
                      className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-xs font-bold tabular-nums text-foreground transition-colors outline-none hover:border-primary hover:bg-primary-soft hover:text-accent-text focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </aside>
        </div>
      </div>

      <AlertDialog open={pending !== null} onOpenChange={open => { if (!open && !busy) setPending(null) }}>
        {pending && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t(`${pending}_title`)}</AlertDialogTitle>
              <AlertDialogDescription className="[overflow-wrap:anywhere]">{t(`${pending}_text`)}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="exercise-moderation-note" className={fieldLabel}>
                {t(MODERATION_NOTE_REQUIRED.includes(pending) ? 'reasonRequired' : 'noteOptional')}
              </Label>
              <Textarea
                id="exercise-moderation-note"
                rows={4}
                maxLength={MODERATION_NOTE_MAX}
                className="max-h-48 overflow-y-auto rounded-lg bg-background/70"
                value={note}
                aria-invalid={noteError && !note.trim()}
                aria-describedby="exercise-moderation-note-hint"
                onChange={e => { setNote(e.target.value); setNoteError(false) }}
              />
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                <p id="exercise-moderation-note-hint" className="font-medium text-danger">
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
              <Button variant={VARIANT[pending] === 'outline' ? 'default' : VARIANT[pending]} className={touch} disabled={busy} onClick={() => void confirm()}>
                {t(pending)}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </main>
  )
}
