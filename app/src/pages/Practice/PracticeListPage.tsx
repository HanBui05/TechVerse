import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Code2, Cpu, Database, Dumbbell, FileStack, History, Layers, ListChecks, MessageSquare, RefreshCw, RotateCcw, Search, Terminal, X } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { Pagination } from '../../components/Pagination'
import { HeroFloatIcon, PageHero } from '../../components/layout/PageHero'
import { difficultyLabel, practiceErrorText, practiceText, typeLabel } from '../../data/exerciseI18n'
import { practice, practiceFilter, practiceSearch } from '../../services/exerciseService'
import { formatDate } from '../Author/AuthorBlogsPage'
import { touch } from '../Courses/courseParts'
import type { ArticleOption, Page } from '../../types/articles'
import type { ExerciseDifficulty, PracticeAttempt, PracticeFilter, PracticeSet } from '../../types/exercises'
import type { Language } from '../../types/preferences'

export const DIFFICULTY_TONE: Record<ExerciseDifficulty, 'green' | 'amber' | 'rose'> = { EASY: 'green', MEDIUM: 'amber', HARD: 'rose' }
const GRID = 'grid list-none gap-6 sm:grid-cols-2 xl:grid-cols-3'

/** One line about my last attempt, from the stored score (quiz: n/total (p%), cards: remembered n/total). */
export function lastAttemptLine(attempt: PracticeAttempt, language: Language) {
  const t = practiceText(language)
  const values = { correct: attempt.correctCount, total: attempt.totalCount, percent: attempt.percent, date: formatDate(attempt.completedAt, language) }
  return t(attempt.type === 'FLASHCARD' ? 'lastCards' : 'lastQuiz', values)
}

function scoreBarTone(percent: number) {
  if (percent >= 80) return 'bg-tone-green-fg'
  if (percent >= 50) return 'bg-tone-amber-fg'
  return 'bg-tone-rose-fg'
}

function PracticeCard({ set, language }: { set: PracticeSet; language: Language }) {
  const t = practiceText(language)
  const isCard = set.type === 'FLASHCARD'
  const TypeIcon = isCard ? Layers : ListChecks
  const pct = set.lastAttempt ? Math.min(100, Math.max(0, set.lastAttempt.percent)) : null
  return <Link to={`/practice/${set.id}`} className="group flex min-w-0 flex-1 rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">
    <Card className="flex w-full flex-col justify-between gap-4 rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md motion-reduce:transition-none dark:shadow-none">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text transition-transform duration-200 group-hover:scale-105">
            <TypeIcon className="size-5" />
          </span>
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge variant="secondary" className="font-medium text-muted-foreground">{typeLabel[set.type][language]}</Badge>
            <Badge tone={DIFFICULTY_TONE[set.difficulty]} className="font-semibold">{difficultyLabel[set.difficulty][language]}</Badge>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-accent-text [overflow-wrap:anywhere]">{set.title}</h2>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">{t(isCard ? 'cards' : 'questions', { n: set.questionCount })}</span>
            <span aria-hidden>·</span>
            <span className="rounded-md bg-secondary px-2 py-0.5 font-medium text-muted-foreground">{set.topic.name}</span>
          </p>
        </div>

        {set.lastAttempt && <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden />
            <span className="truncate">{lastAttemptLine(set.lastAttempt, language)}</span>
          </p>
          {pct !== null && <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full transition-all duration-300', scoreBarTone(pct))} style={{ width: `${pct}%` }} />
          </div>}
        </div>}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/80 pt-3.5">
        <p className="truncate text-xs text-muted-foreground">{t('by', { name: set.author.fullName })}</p>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent-text">
          {set.lastAttempt ? (language === 'vi' ? 'Làm lại' : 'Retake') : (language === 'vi' ? 'Luyện ngay' : 'Practice')}
          <ArrowRight aria-hidden className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Card>
  </Link>
}

/** Public catalogue. The URL is the only filter/page state, so F5 and shared links keep it; open to Guests. */
export function PracticeListPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const t = practiceText(language)
  const [params, setParams] = useSearchParams()
  const filter = practiceFilter(params)
  const search = practiceSearch(filter).toString()
  // A malformed filter (unknown enum, bad page) is rewritten instead of reaching the API as a 400.
  useEffect(() => { if (params.toString() !== search) setParams(search, { replace: true }) }, [params, search, setParams])
  const [keyword, setKeyword] = useState(filter.keyword)
  const [data, setData] = useState<Page<PracticeSet> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const latest = useRef(0)
  useEffect(() => { setKeyword(filter.keyword) }, [filter.keyword])
  useEffect(() => { practice.options().then(setTopics, () => {}) }, [])

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true); setError('')
    try {
      const result = await practice.list(practiceFilter(new URLSearchParams(search)))
      if (id === latest.current) setData(result)
    } catch (e) {
      if (id === latest.current) { setData(null); setError(practiceErrorText(e, language, t('loadError'))) }
    } finally { if (id === latest.current) setLoading(false) }
  }, [search, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])
  // A shrunken result set can leave the page past the end: step back to the last real page.
  useEffect(() => { if (data && !data.content.length && filter.page > 0 && data.totalPages > 0) setParams(practiceSearch({ ...filter, page: data.totalPages - 1 }), { replace: true }) }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (patch: Partial<PracticeFilter>) => setParams(practiceSearch({ ...filter, page: 0, ...patch }))
  const submit = (event: FormEvent) => { event.preventDefault(); commit({ keyword }) }
  // Live search like the interview list: 250 ms after the last key; replace so typing leaves one history entry.
  useEffect(() => {
    if (keyword.trim() === filter.keyword) return
    const timer = window.setTimeout(() => setParams(practiceSearch({ ...filter, page: 0, keyword }), { replace: true }), 250)
    return () => window.clearTimeout(timer)
  }, [keyword]) // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = search !== ''
  const select = 'h-9 w-full rounded-lg bg-background'
  const fieldLabel = 'text-[11px] font-semibold uppercase tracking-wider text-muted-foreground'

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
    <PageHero
      compact
      kicker={language === 'vi' ? 'Trắc nghiệm & Flashcard' : 'Quizzes & Flashcards'}
      kickerIcon={Dumbbell}
      title={language === 'vi' ? <>Luyện <span className="text-accent-text">tập</span> thực chiến</> : t('title')}
      subtitle={t('subtitle')}
      stats={[
        { icon: FileStack, value: data ? data.totalElements : null, label: language === 'vi' ? 'Bộ bài tập' : 'Sets' },
        { icon: Layers, value: topics.length || null, label: language === 'vi' ? 'Chủ đề' : 'Topics' },
      ]}
      floating={[
        <HeroFloatIcon icon={Dumbbell} />,
        <HeroFloatIcon icon={ListChecks} />,
        <HeroFloatIcon icon={Code2} />,
        <HeroFloatIcon icon={Database} />,
        <HeroFloatIcon icon={Terminal} />,
        <HeroFloatIcon icon={Cpu} />,
      ]}
      actions={authenticated ? (
        <Button asChild variant="outline" size="sm" className={cn('rounded-full bg-card/80 px-4', touch)}>
          <Link to="/me/practice"><History className="text-accent-text" aria-hidden />{t('history')}</Link>
        </Button>
      ) : undefined}
    />

    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <Card className="flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        <h2 className="sr-only">{t('filters')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] lg:items-end">
          <form role="search" onSubmit={submit} className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
            <Label htmlFor="practice-search" className={fieldLabel}>{t('search')}</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="practice-search" type="search" enterKeyHint="search" maxLength={100} value={keyword} onChange={e => setKeyword(e.target.value)} placeholder={t('searchPlaceholder')}
                className={cn('h-9 rounded-lg bg-background pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden', touch)} />
              {keyword && <button type="button" aria-label={t('clearSearch')} onClick={() => { setKeyword(''); commit({ keyword: '' }) }}
                className={cn('absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground', touch)}><X className="size-4" aria-hidden /></button>}
            </div>
          </form>
          {topics.length > 0 && <div className="flex flex-col gap-1.5">
            <Label htmlFor="practice-topic" className={fieldLabel}>{t('topic')}</Label>
            <NativeSelect id="practice-topic" className={cn(select, touch)} value={filter.topicId} onChange={e => commit({ topicId: e.target.value })}>
              <NativeSelectOption value="">{t('allTopics')}</NativeSelectOption>
              {topics.map(topic => <NativeSelectOption key={topic.id} value={topic.id}>{topic.name}</NativeSelectOption>)}
            </NativeSelect></div>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="practice-difficulty" className={fieldLabel}>{t('difficulty')}</Label>
            <NativeSelect id="practice-difficulty" className={cn(select, touch)} value={filter.difficulty} onChange={e => commit({ difficulty: e.target.value as PracticeFilter['difficulty'] })}>
              <NativeSelectOption value="">{t('allDifficulties')}</NativeSelectOption>
              {(['EASY', 'MEDIUM', 'HARD'] as const).map(value => <NativeSelectOption key={value} value={value}>{difficultyLabel[value][language]}</NativeSelectOption>)}
            </NativeSelect></div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="practice-type" className={fieldLabel}>{t('type')}</Label>
            <NativeSelect id="practice-type" className={cn(select, touch)} value={filter.type} onChange={e => commit({ type: e.target.value as PracticeFilter['type'] })}>
              <NativeSelectOption value="">{t('allTypes')}</NativeSelectOption>
              {(['MULTIPLE_CHOICE', 'FLASHCARD'] as const).map(value => <NativeSelectOption key={value} value={value}>{typeLabel[value][language]}</NativeSelectOption>)}
            </NativeSelect></div>
        </div>

        {topics.length > 0 && <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
          <button type="button" aria-pressed={filter.topicId === ''} onClick={() => commit({ topicId: '' })}
            className={cn('cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring', touch,
              filter.topicId === '' ? 'border-primary-soft-border bg-primary-soft font-semibold text-accent-text' : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground')}>
            {t('allTopics')}
          </button>
          {topics.map(topic => {
            const active = filter.topicId === topic.id
            return <button key={topic.id} type="button" aria-pressed={active} onClick={() => commit({ topicId: active ? '' : topic.id })}
              className={cn('cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring', touch,
                active ? 'border-primary-soft-border bg-primary-soft font-semibold text-accent-text' : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground')}>
              {topic.name}
            </button>
          })}
          {filtered && data && data.content.length > 0 && <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => setParams(new URLSearchParams())}>
            <RotateCcw className="size-3" aria-hidden />{t('clearFilters')}
          </Button>}
        </div>}
      </Card>

      {!error && data && data.content.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {language === 'vi'
            ? <>Hiển thị <strong className="font-semibold text-foreground">{data.content.length}</strong> / <strong className="font-semibold text-foreground">{data.totalElements}</strong> bộ bài tập</>
            : <>Showing <strong className="font-semibold text-foreground">{data.content.length}</strong> of <strong className="font-semibold text-foreground">{data.totalElements}</strong> sets</>}
        </p>
        <Link to="/interview" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text transition-colors hover:underline">
          <MessageSquare className="size-3.5" aria-hidden />
          {language === 'vi' ? 'Chuyển sang Ôn phỏng vấn theo chủ đề' : 'Switch to Interview Prep'}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>}

      {error
        ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => void load()}><RefreshCw aria-hidden />{t('retry')}</Button></div>
        : loading && !data
          ? <ul role="status" aria-label={t('loading')} className={GRID}>{Array.from({ length: 6 }, (_, i) => <li key={i}><Skeleton className="h-52 rounded-2xl" /></li>)}</ul>
          : data && !data.content.length
            ? <EmptyState icon={Dumbbell} title={filtered ? t('noMatch') : t('empty')} action={filtered && <Button type="button" variant="outline" className={cn('rounded-full', touch)} onClick={() => setParams(new URLSearchParams())}>{t('clearFilters')}</Button>} />
            : data && <ul aria-label={t('list')} aria-busy={loading} className={GRID}>{data.content.map(set => <li key={set.id} className="flex min-w-0"><PracticeCard set={set} language={language} /></li>)}</ul>}

      {data && !error && <Pagination language={language} page={filter.page} totalPages={data.totalPages} loading={loading} onPageChange={page => setParams(practiceSearch({ ...filter, page }))} />}
    </div>
  </main>
}
