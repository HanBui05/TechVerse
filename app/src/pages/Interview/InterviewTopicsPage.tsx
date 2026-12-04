import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bookmark, CheckCircle2, Layers, LayoutGrid, List, MessageSquareQuote, RefreshCw, Search, Sparkles, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { TopicIcon, useBrandIcons, type IconMap } from '../Admin/topicIcons'
import { interviewLevelTone } from '../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import { interviewLevelLabel, learnerInterviewErrorText, learnerInterviewText } from '../../data/interviewI18n'
import { publicInterviews } from '../../services/interviewService'
import type { InterviewLevel, InterviewTopicOverview } from '../../types/interview'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const LEVELS: InterviewLevel[] = ['EASY', 'MEDIUM', 'HARD']

/** Level chips with counts; levels without questions are left out. */
export function LevelChips({ levels, language }: { levels: Record<InterviewLevel, number>; language: Language }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {LEVELS.filter(l => levels[l] > 0).map(l => (
        <Badge key={l} tone={interviewLevelTone(l)}>
          {interviewLevelLabel[l][language]} {levels[l]}
        </Badge>
      ))}
    </div>
  )
}

/** Thin "reviewed x/y" bar; the parent decides whether to show it (signed-in only). */
export function ReviewProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-tone-green-fg transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{label}</span>
    </div>
  )
}

function Stat({ icon: Icon, value, label }: { icon: LucideIcon; value: number | null; label: string }) {
  return (
    <div className="flex flex-1 items-center gap-3 px-3 py-3 sm:px-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-accent-text sm:size-10">
        <Icon aria-hidden className="size-4 sm:size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        {value === null ? <Skeleton className="h-6 w-8" /> : <span className="text-lg font-bold tabular-nums sm:text-xl">{value}</span>}
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">{label}</span>
      </div>
    </div>
  )
}

function TopicCard({ topic, icons, language }: { topic: InterviewTopicOverview; icons: IconMap | null; language: Language }) {
  const t = learnerInterviewText(language)
  return (
    <Link
      to={`/interview/topics/${topic.id}`}
      className="group flex h-full flex-col rounded-xl border border-border bg-card text-card-foreground transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <TopicIcon icon={topic.icon} name={topic.name} icons={icons} className="size-12" />
          <div className="flex flex-col items-end">
            <span className="text-2xl font-bold leading-none tabular-nums text-accent-text">{topic.total}</span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t('statQuestions')}</span>
          </div>
        </div>
        <h2 className="text-base font-bold">{topic.name}</h2>
        {topic.description && <p className="line-clamp-2 text-sm text-muted-foreground">{topic.description}</p>}
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <LevelChips levels={topic.levels} language={language} />
          {topic.reviewed !== null && (
            <ReviewProgress done={topic.reviewed} total={topic.total} label={t('progress', { done: topic.reviewed, total: topic.total })} />
          )}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm font-semibold text-accent-text">
        {t('viewTopic')}
        <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}

export function InterviewTopicsPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const t = learnerInterviewText(language)
  const icons = useBrandIcons()
  const [topics, setTopics] = useState<InterviewTopicOverview[] | null>(null)
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let live = true
    setTopics(null)
    setError('')
    publicInterviews
      .topics()
      .then(result => live && setTopics(result))
      .catch(e => live && setError(learnerInterviewErrorText(e, language, t('loadError'))))
    return () => {
      live = false
    }
  }, [run, language, authenticated]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = query.trim().toLowerCase()
  const shown = useMemo(
    () => (topics ?? []).filter(x => !q || x.name.toLowerCase().includes(q) || (x.description ?? '').toLowerCase().includes(q)),
    [topics, q],
  )
  const loaded = topics !== null
  const totalQuestions = loaded ? topics.reduce((sum, x) => sum + x.total, 0) : null
  const levelCount = loaded ? LEVELS.filter(l => topics.some(x => x.levels[l] > 0)).length : null
  // Decorative logos: the topics with the most questions that have a logo.
  const deco = (topics ?? []).filter(x => x.icon).slice(0, 4)

  return (
    <main className="tw-page mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 pb-20 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card px-4 py-10 sm:px-8 sm:py-14">
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-80 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        {deco.map((x, i) => (
          <span
            key={x.id}
            aria-hidden
            className={`pointer-events-none absolute hidden opacity-25 lg:block ${['top-8 left-10 -rotate-6', 'bottom-10 left-20 rotate-6', 'top-10 right-12 rotate-6', 'bottom-8 right-24 -rotate-6'][i]}`}
          >
            <TopicIcon icon={x.icon} name={x.name} icons={icons} className="size-14" />
          </span>
        ))}

        <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-accent-text">
            <Sparkles aria-hidden className="size-3.5" />
            {t('kicker')}
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t('heroBefore')}
            <span className="text-accent-text">{t('heroEm')}</span>
            {t('heroAfter')}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">{t('heroSubtitle')}</p>

          <div className="flex w-full divide-x divide-border rounded-xl border border-border bg-background/60">
            <Stat icon={List} value={totalQuestions} label={t('statQuestions')} />
            <Stat icon={LayoutGrid} value={loaded ? topics.length : null} label={t('statTopics')} />
            <Stat icon={TrendingUp} value={levelCount} label={t('statLevels')} />
          </div>

          {(!loaded || topics.length > 0) && (
            <div className="relative w-full">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label={t('searchTopics')}
                placeholder={t('searchTopics')}
                value={query}
                className={`h-11 pl-9 ${touch}`}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            {authenticated && (
              <>
                <Button asChild variant="outline" size="sm" className={touch}>
                  <Link to="/interview/questions?mark=SAVED">
                    <Bookmark aria-hidden />
                    {t('shortcutSaved')}
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm" className={touch}>
                  <Link to="/interview/questions?mark=REVIEWED">
                    <CheckCircle2 aria-hidden />
                    {t('shortcutReviewed')}
                  </Link>
                </Button>
              </>
            )}
            <Button asChild variant="outline" size="sm" className={touch}>
              <Link to="/interview/questions">
                <Layers aria-hidden />
                {t('allQuestions')}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}>
            <RefreshCw aria-hidden />
            {t('retry')}
          </Button>
        </div>
      ) : !loaded ? (
        <div role="status" aria-label={t('loading')} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : topics.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title={t('noTopics')} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t('noTopicMatch', { q: query.trim() })}
          action={
            <Button asChild variant="outline" className={touch}>
              <Link to={`/interview/questions?keyword=${encodeURIComponent(query.trim())}`}>{t('searchAllQuestions', { q: query.trim() })}</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(x => (
            <li key={x.id}>
              <TopicCard topic={x} icons={icons} language={language} />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
