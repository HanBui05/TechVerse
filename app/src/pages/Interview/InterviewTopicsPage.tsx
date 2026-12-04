import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bookmark, CheckCircle2, Code2, Cpu, Database, Dumbbell, Globe, Layers, LayoutGrid, List, MessageSquareQuote, RefreshCw, Search, Terminal, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { HeroFloatIcon, PageHero } from '../../components/layout/PageHero'
import { TopicIcon, useBrandIcons, type IconMap } from '../Admin/topicIcons'
import { interviewLevelLabel, learnerInterviewErrorText, learnerInterviewText } from '../../data/interviewI18n'
import { publicInterviews } from '../../services/interviewService'
import type { InterviewLevel, InterviewTopicOverview } from '../../types/interview'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const LEVELS: InterviewLevel[] = ['EASY', 'MEDIUM', 'HARD']

/** Uniform neutral level chips matching javabuilder.online (no rainbow pill noise). */
export function LevelChips({ levels, language }: { levels: Record<InterviewLevel, number>; language: Language }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {LEVELS.filter(l => levels[l] > 0).map(l => (
        <Badge key={l} variant="secondary" className="font-medium text-muted-foreground">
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
    <div className="flex items-center gap-2.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{label}</span>
    </div>
  )
}

function TopicCard({ topic, icons, language }: { topic: InterviewTopicOverview; icons: IconMap | null; language: Language }) {
  const t = learnerInterviewText(language)
  return (
    <Link
      to={`/interview/topics/${topic.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none dark:shadow-none"
    >
      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="flex items-start justify-between gap-3">
          <TopicIcon icon={topic.icon} name={topic.name} icons={icons} className="size-12 rounded-xl transition-transform duration-200 group-hover:scale-105" />
          <div className="flex flex-col items-end">
            <span className="text-2xl font-extrabold leading-none tabular-nums text-accent-text">{topic.total}</span>
            <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t('statQuestions')}</span>
          </div>
        </div>
        <h2 className="text-base font-bold text-foreground transition-colors group-hover:text-accent-text">{topic.name}</h2>
        {topic.description && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{topic.description}</p>}
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <LevelChips levels={topic.levels} language={language} />
          {topic.reviewed !== null && (
            <ReviewProgress done={topic.reviewed} total={topic.total} label={t('progress', { done: topic.reviewed, total: topic.total })} />
          )}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border/80 bg-muted/20 px-5 py-3 text-xs font-semibold text-accent-text transition-colors group-hover:bg-primary-soft/50">
        <span>{t('viewTopic')}</span>
        <ArrowRight aria-hidden className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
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
  const totalReviewed = loaded && authenticated && topics.some(x => x.reviewed !== null)
    ? topics.reduce((sum, x) => sum + (x.reviewed ?? 0), 0)
    : null
  const levelCount = loaded ? LEVELS.filter(l => topics.some(x => x.levels[l] > 0)).length : null

  // 6 evenly balanced floating brand logos along left and right hero edges (padded with tech icons if fewer than 6).
  const decoTopics = (topics ?? []).filter(x => x.icon).slice(0, 6)
  const fallbackIcons = [Code2, Database, Terminal, Globe, Cpu, Layers]
  const floating = Array.from({ length: 6 }, (_, i) => {
    const topic = decoTopics[i]
    if (topic) {
      return <TopicIcon key={topic.id} icon={topic.icon} name={topic.name} icons={icons} className="size-16 rounded-2xl border-border/90 bg-card shadow-sm xl:size-18 dark:bg-secondary/80" />
    }
    const FallbackIcon = fallbackIcons[i % fallbackIcons.length]
    return <HeroFloatIcon key={`fallback-${i}`} icon={FallbackIcon} />
  })

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-16">
      <PageHero
        kicker={t('kicker')}
        kickerIcon={MessageSquareQuote}
        title={
          <>
            {t('heroBefore')}
            <span className="text-accent-text">{t('heroEm')}</span>
            {t('heroAfter')}
          </>
        }
        subtitle={t('heroSubtitle')}
        stats={[
          { icon: List, value: totalQuestions, label: t('statQuestions') },
          { icon: LayoutGrid, value: loaded ? topics.length : null, label: t('statTopics') },
          { icon: TrendingUp, value: levelCount, label: t('statLevels') },
        ]}
        floating={floating}
        actions={
          <>
            {authenticated && (
              <>
                <Button asChild variant="outline" size="sm" className={`rounded-full bg-card/80 px-4 ${touch}`}>
                  <Link to="/interview/questions?mark=SAVED">
                    <Bookmark className="text-accent-text" aria-hidden />
                    {t('shortcutSaved')}
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm" className={`rounded-full bg-card/80 px-4 ${touch}`}>
                  <Link to="/interview/questions?mark=REVIEWED">
                    <CheckCircle2 className="text-tone-green-fg" aria-hidden />
                    {t('shortcutReviewed')}
                  </Link>
                </Button>
              </>
            )}
            <Button asChild variant="outline" size="sm" className={`rounded-full bg-card/80 px-4 ${touch}`}>
              <Link to="/interview/questions">
                <Layers className="text-accent-text" aria-hidden />
                {t('allQuestions')}
              </Link>
            </Button>
          </>
        }
      >
        {(!loaded || topics.length > 0) && (
          <div className="relative mt-1 w-full max-w-xl">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={t('searchTopics')}
              placeholder={t('searchTopics')}
              value={query}
              className={`h-11 rounded-xl bg-card pl-10 shadow-2xs dark:bg-background/80 ${touch}`}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
        )}
      </PageHero>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {!error && loaded && topics.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-sm text-muted-foreground">
                {language === 'vi'
                  ? <>Đang hiển thị <strong className="font-semibold text-foreground">{shown.length}</strong> / <strong className="font-semibold text-foreground">{topics.length}</strong> chủ đề</>
                  : <>Showing <strong className="font-semibold text-foreground">{shown.length}</strong> of <strong className="font-semibold text-foreground">{topics.length}</strong> topics</>}
              </p>
              {totalReviewed !== null && totalQuestions !== null && totalQuestions > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-0.5 text-xs font-semibold tabular-nums text-accent-text">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  {language === 'vi'
                    ? `Tổng tiến độ: ${totalReviewed}/${totalQuestions} câu (${Math.round((totalReviewed / totalQuestions) * 100)}%)`
                    : `Overall: ${totalReviewed}/${totalQuestions} (${Math.round((totalReviewed / totalQuestions) * 100)}%)`}
                </span>
              )}
            </div>
            <Link to="/practice" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text transition-colors hover:underline">
              <Dumbbell className="size-3.5" aria-hidden />
              {language === 'vi' ? 'Luyện tập trắc nghiệm & Flashcard' : 'Practice Quizzes & Flashcards'}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        )}

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        ) : !loaded ? (
          <div role="status" aria-label={t('loading')} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : topics.length === 0 ? (
          <EmptyState icon={MessageSquareQuote} title={t('noTopics')} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Search}
            title={t('noTopicMatch', { q: query.trim() })}
            action={
              <Button asChild variant="outline" className={`rounded-full ${touch}`}>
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
      </div>
    </main>
  )
}
