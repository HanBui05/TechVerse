import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, Layers, Lightbulb, List, RefreshCw, Search, X } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { TopicIcon, useBrandIcons } from '../Admin/topicIcons'
import { interviewLevelTone } from '../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import { interviewLevelLabel, learnerInterviewErrorText, learnerInterviewText } from '../../data/interviewI18n'
import { publicInterviews } from '../../services/interviewService'
import type { InterviewLevel, InterviewTopicOverview, InterviewViewerState, PublishedInterviewQuestion } from '../../types/interview'
import type { Language } from '../../types/preferences'
import { InterviewQuestionBody } from './InterviewDetailPage'
import { LevelChips, ReviewProgress } from './InterviewTopicsPage'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const PAGE = 50 // the API maximum
type Tab = 'ALL' | InterviewLevel | 'UNREVIEWED'

// Rows show the question as plain text: drop code fences, link targets and markdown marks.
export const plainText = (md: string) =>
  md.replace(/```[\s\S]*?```/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_#>~|]/g, '').replace(/\s+/g, ' ').trim()

export function InterviewStudyPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const { topicId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const t = learnerInterviewText(language)
  const icons = useBrandIcons()
  const bodyTop = useRef<HTMLDivElement>(null)

  const [topic, setTopic] = useState<InterviewTopicOverview | null | 'gone'>(null)
  const [items, setItems] = useState<PublishedInterviewQuestion[] | null>(null)
  const [hasNext, setHasNext] = useState(false)
  const [nextPage, setNextPage] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)
  const [tab, setTab] = useState<Tab>('ALL')
  const [keyword, setKeyword] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)

  const loadPage = (page: number) =>
    publicInterviews.list({ topicId, page, size: PAGE }).then(res => {
      setItems(old => (page === 0 ? res.content : [...(old ?? []), ...res.content.filter(x => !old?.some(o => o.id === x.id))]))
      setHasNext(res.hasNext)
      setNextPage(page + 1)
    })

  useEffect(() => {
    let live = true
    setTopic(null)
    setItems(null)
    setError('')
    setTab('ALL')
    setKeyword('')
    publicInterviews
      .topics()
      .then(all => {
        if (!live) return
        const found = all.find(x => x.id === topicId)
        setTopic(found ?? 'gone')
        // An inactive or empty topic never reaches the list call.
        if (found) return loadPage(0)
      })
      .catch(e => live && setError(learnerInterviewErrorText(e, language, t('loadError'))))
    return () => {
      live = false
    }
  }, [topicId, run, language, authenticated]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = params.get('q')
  const current = items?.find(x => x.id === q) ?? items?.[0] ?? null

  // Unknown or hidden ?q= falls back to the first question, and the URL follows.
  useEffect(() => {
    if (current && current.id !== q) setParams({ q: current.id }, { replace: true })
  }, [current, q, setParams])

  const kw = keyword.trim().toLowerCase()
  const filtered = useMemo(
    () =>
      (items ?? []).filter(
        x =>
          (tab === 'ALL' || (tab === 'UNREVIEWED' ? !x.viewer?.reviewed : x.level === tab)) &&
          (!kw || plainText(x.question).toLowerCase().includes(kw)),
      ),
    [items, tab, kw],
  )
  const index = current ? filtered.findIndex(x => x.id === current.id) : -1

  const open = (id: string) => {
    setParams({ q: id }, { replace: true })
    setSheetOpen(false)
    bodyTop.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }

  const onViewerChange = (id: string, viewer: InterviewViewerState) => {
    const before = items?.find(x => x.id === id)?.viewer?.reviewed ?? false
    setItems(old => old?.map(x => (x.id === id ? { ...x, viewer } : x)) ?? old)
    if (before !== viewer.reviewed)
      setTopic(old => (old && old !== 'gone' && old.reviewed !== null ? { ...old, reviewed: old.reviewed + (viewer.reviewed ? 1 : -1) } : old))
  }

  const frame = (body: ReactNode) => (
    <main className="tw-page mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 pb-20 sm:px-6 lg:px-8">
      <Link
        to="/interview"
        className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors pointer-coarse:min-h-11 hover:border-primary/40 hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-3.5" />
        {t('backToTopics')}
      </Link>
      {body}
    </main>
  )

  if (topic === 'gone') {
    return frame(
      <EmptyState
        title={t('topicGone')}
        action={
          <Button asChild variant="outline" className={cn('rounded-full', touch)}>
            <Link to="/interview">{t('backToTopics')}</Link>
          </Button>
        }
      />,
    )
  }

  if (error && !topic) {
    return frame(<ErrorBlock text={error} retry={t('retry')} onRetry={() => setRun(r => r + 1)} />)
  }

  if (!topic) {
    return frame(
      <div role="status" aria-label={t('loading')} className="flex flex-col gap-6">
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>,
    )
  }

  const listPanel = (
    <div className="flex min-h-0 w-full flex-col gap-3.5">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={t('searchInTopic')}
          placeholder={t('searchInTopic')}
          value={keyword}
          className={cn('h-9 rounded-lg bg-background pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden', touch)}
          onChange={e => setKeyword(e.target.value)}
        />
        {keyword && (
          <button
            type="button"
            aria-label={t('showAll')}
            onClick={() => setKeyword('')}
            className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <div role="group" aria-label={t('level')} className="flex flex-wrap gap-1.5">
        {(['ALL', 'EASY', 'MEDIUM', 'HARD', ...(authenticated ? ['UNREVIEWED' as const] : [])] as Tab[]).map(x => (
          <Button
            key={x}
            type="button"
            size="sm"
            variant={tab === x ? 'default' : 'outline'}
            aria-pressed={tab === x}
            className={cn('h-7 rounded-full px-2.5 text-xs', touch)}
            onClick={() => setTab(x)}
          >
            {x === 'ALL' ? t('tabAll') : x === 'UNREVIEWED' ? t('tabUnreviewed') : interviewLevelLabel[x][language]}
          </Button>
        ))}
      </div>
      {error ? (
        <ErrorBlock text={error} retry={t('retry')} onRetry={() => setRun(r => r + 1)} />
      ) : items === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-2.5 rounded-xl border border-dashed border-border bg-background/50 p-4 text-sm text-muted-foreground">
          {t('noneInFilter')}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn('rounded-full', touch)}
            onClick={() => {
              setTab('ALL')
              setKeyword('')
            }}
          >
            {t('showAll')}
          </Button>
        </div>
      ) : (
        <ol className="-mx-1 flex flex-col gap-1.5 overflow-y-auto px-1">
          {filtered.map(x => {
            const active = current?.id === x.id
            const n = (items ?? []).indexOf(x) + 1
            return (
              <li key={x.id}>
                <button
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => open(x.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-start gap-2.5 rounded-xl border border-l-3 px-3 py-2.5 text-left text-sm transition-all focus-visible:outline-2 focus-visible:outline-ring',
                    active
                      ? 'border-primary-soft-border border-l-primary bg-primary-soft/85 font-semibold text-foreground shadow-2xs'
                      : 'border-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  {authenticated ? (
                    x.viewer?.reviewed ? (
                      <CircleCheck aria-label={t('reviewed')} className="mt-0.5 size-4 shrink-0 text-tone-green-fg" />
                    ) : (
                      <Circle aria-hidden className={cn('mt-0.5 size-4 shrink-0', active ? 'text-accent-text' : 'text-muted-foreground/60')} />
                    )
                  ) : (
                    <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums', active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')}>
                      {n}
                    </span>
                  )}
                  <span className="line-clamp-3 flex-1 leading-snug [overflow-wrap:anywhere]">{plainText(x.question)}</span>
                  <Badge tone={interviewLevelTone(x.level)} className="shrink-0">
                    {interviewLevelLabel[x.level][language]}
                  </Badge>
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {hasNext && !error && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn('rounded-full', touch)}
          disabled={loadingMore}
          onClick={() => {
            setLoadingMore(true)
            loadPage(nextPage)
              .catch(e => setError(learnerInterviewErrorText(e, language, t('loadError'))))
              .finally(() => setLoadingMore(false))
          }}
        >
          {t('loadMore')}
        </Button>
      )}
    </div>
  )

  const progressLabel = topic.reviewed !== null ? t('progress', { done: topic.reviewed, total: topic.total }) : ''

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-20">
      <section className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Link
              to="/interview"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors pointer-coarse:min-h-11 hover:border-primary/40 hover:text-foreground"
            >
              <ArrowLeft aria-hidden className="size-3.5" />
              {t('backToTopics')}
            </Link>
            <Link
              to="/interview/questions"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <Layers className="size-3.5 text-accent-text" aria-hidden />
              {t('allQuestions')}
            </Link>
          </div>

          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <TopicIcon icon={topic.icon} name={topic.name} icons={icons} className="size-14 rounded-2xl shadow-2xs sm:size-16" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{topic.name}</h1>
                <span className="rounded-full border border-primary-soft-border bg-primary-soft px-3 py-0.5 text-xs font-bold tabular-nums text-accent-text">
                  {t('questionsCount', { n: topic.total })}
                </span>
              </div>
              {topic.description && <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{topic.description}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <LevelChips levels={topic.levels} language={language} />
              </div>
              {topic.reviewed !== null && (
                <div className="max-w-xl pt-1">
                  <ReviewProgress done={topic.reviewed} total={topic.total} label={progressLabel} />
                </div>
              )}
            </div>
          </header>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-7xl items-start gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:px-8">
        <aside aria-label={t('questionList', { n: topic.total })} className="hidden flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100vh-6rem)] dark:shadow-none">
          <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/25 px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{language === 'vi' ? 'Danh sách câu hỏi' : 'Questions'}</span>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
              {items ? `${filtered.length}/${Math.max(topic.total, items.length)}` : topic.total}
            </span>
          </div>
          <div className="flex min-h-0 flex-1 p-4">
            {listPanel}
          </div>
        </aside>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <Button type="button" variant="outline" className={cn('justify-between rounded-xl bg-card lg:hidden', touch)} onClick={() => setSheetOpen(true)}>
            <span className="flex items-center gap-2 font-semibold">
              <List className="text-accent-text" aria-hidden />
              {t('questionList', { n: topic.total })}
            </span>
            <ChevronDown aria-hidden />
          </Button>
          <SheetContent
            side="bottom"
            closeLabel={t('back')}
            className="max-h-[85vh] gap-0 overflow-y-auto rounded-t-2xl"
            // Focus the open question, not the search box, so the phone keyboard does not cover the list.
            onOpenAutoFocus={e => {
              e.preventDefault()
              const sheet = e.currentTarget as HTMLElement
              ;(sheet.querySelector<HTMLElement>('[aria-current="true"]') ?? sheet.querySelector<HTMLElement>('button'))?.focus()
            }}
          >
            <SheetHeader className="px-4 pt-4 pb-2">
              <SheetTitle>{t('questionList', { n: topic.total })}</SheetTitle>
            </SheetHeader>
            <div className="px-4 pb-6">{listPanel}</div>
          </SheetContent>
        </Sheet>

        <div ref={bodyTop} className="flex scroll-mt-20 flex-col gap-6">
          {current ? (
            <>
              <InterviewQuestionBody
                key={current.id}
                item={current}
                language={language}
                authenticated={authenticated}
                returnTo={`/interview/topics/${topicId}?q=${current.id}`}
                onGone={() => setRun(r => r + 1)}
                onViewerChange={v => onViewerChange(current.id, v)}
                toolbar={
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-primary-soft-border bg-primary-soft px-3 py-0.5 text-xs font-bold tabular-nums text-accent-text">
                      {t('questionOf', { i: (items ?? []).indexOf(current) + 1, n: Math.max(topic.total, items?.length ?? 0) })}
                    </span>
                    {current.hasHint && (
                      <Badge tone="amber" className="font-semibold">
                        <Lightbulb aria-hidden className="size-3.5" />
                        {t('hasHintBadge')}
                      </Badge>
                    )}
                  </div>
                }
              />
              <nav aria-label={t('questionList', { n: topic.total })} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-2xs dark:shadow-none">
                <Button
                  type="button"
                  variant="outline"
                  className={cn('rounded-full px-4', touch)}
                  disabled={index <= 0}
                  onClick={() => index > 0 && open(filtered[index - 1].id)}
                >
                  <ChevronLeft aria-hidden />
                  {t('prev')}
                </Button>
                {index >= 0 && (
                  <span className="hidden text-xs font-semibold tabular-nums text-muted-foreground sm:inline">
                    {index + 1} / {filtered.length}
                  </span>
                )}
                <Button
                  type="button"
                  className={cn('rounded-full px-5', touch)}
                  disabled={index >= filtered.length - 1}
                  onClick={() => index < filtered.length - 1 && open(filtered[index + 1].id)}
                >
                  {t('next')}
                  <ChevronRight aria-hidden />
                </Button>
              </nav>
            </>
          ) : items === null && !error ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : null}
        </div>
      </div>
    </main>
  )
}

function ErrorBlock({ text, retry, onRetry }: { text: string; retry: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
      <span>{text}</span>
      <Button type="button" variant="outline" size="sm" className={touch} onClick={onRetry}>
        <RefreshCw aria-hidden />
        {retry}
      </Button>
    </div>
  )
}
