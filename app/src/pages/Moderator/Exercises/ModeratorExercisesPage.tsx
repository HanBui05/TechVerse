import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays, ClipboardCheck, Layers, ListChecks, RefreshCw, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { EmptyState } from '../../../components/EmptyState'
import { UserAvatar } from '../../../components/UserAvatar'
import { AdminPagination } from '../../Admin/AdminPagination'
import { difficultyLabel, moderatorExerciseErrorText, moderatorExerciseText, statusLabel, typeLabel } from '../../../data/exerciseI18n'
import { moderatorExercises } from '../../../services/exerciseService'
import type { ArticleOption, Page } from '../../../types/articles'
import type { ExerciseStatus, ExerciseType, ModeratorExerciseSummary } from '../../../types/exercises'
import type { Language } from '../../../types/preferences'
import { fieldLabel, formatDate } from '../../Author/AuthorBlogsPage'
import { exerciseTone } from '../../Author/Exercises/AuthorExercisesPage'
import { ModeratorHeader } from '../ModeratorHeader'

const SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
// Drafts are private: the API never returns them, so there is no “Draft” filter.
const STATUSES: ExerciseStatus[] = ['PENDING', 'CHANGES_REQUESTED', 'PUBLISHED', 'AUTHOR_HIDDEN', 'HIDDEN', 'REMOVED']
const ATTENTION: Partial<Record<ExerciseStatus, string>> = {
  PENDING: 'border-l-primary',
  CHANGES_REQUESTED: 'border-l-tone-sky-fg',
  HIDDEN: 'border-l-tone-rose-fg',
  REMOVED: 'border-l-tone-rose-fg',
  AUTHOR_HIDDEN: 'border-l-tone-rose-fg',
}
const DEFAULT = { status: 'PENDING' as ExerciseStatus, type: '' as ExerciseType | '', topicId: '' }

export function ModeratorExercisesPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = moderatorExerciseText(language)
  const vi = language === 'vi'
  const [filters, setFilters] = useState(DEFAULT)
  const [keyword, setKeyword] = useState('')
  const query = useDebouncedValue(keyword.trim())
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<ModeratorExerciseSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const [topicsError, setTopicsError] = useState(false)
  // Only the newest list request may update the page.
  const latest = useRef(0)

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    setError('')
    try {
      const result = await moderatorExercises.list({ page, size: SIZE, keyword: query, ...filters })
      if (id !== latest.current) return
      if (page > 0 && page >= result.totalPages) { setPage(Math.max(0, result.totalPages - 1)); return }
      setData(result)
    } catch (e) {
      if (id === latest.current) setError(moderatorExerciseErrorText(e, language, t('loadError')))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [filters, page, query, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])
  useEffect(() => { setPage(0) }, [query])

  const loadTopics = useCallback(() => {
    setTopicsError(false)
    moderatorExercises.options().then(setTopics, () => setTopicsError(true))
  }, [])
  useEffect(() => { loadTopics() }, [loadTopics])

  const setFilter = (next: Partial<typeof DEFAULT>) => { setFilters(old => ({ ...old, ...next })); setPage(0) }
  const isDefault = !query && (Object.keys(DEFAULT) as (keyof typeof DEFAULT)[]).every(key => filters[key] === DEFAULT[key])
  const clear = () => { setKeyword(''); setFilter(DEFAULT) }
  const items = data?.content ?? []

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <ModeratorHeader
        section={vi ? 'Bài tập' : 'Exercises'}
        icon={ListChecks}
        title={t('title')}
        description={t('subtitle')}
        activePath="/moderator/exercises"
        language={language}
        actions={
          <Button
            variant="outline"
            size="sm"
            className={cn('h-9 rounded-full px-4 font-semibold', touch)}
            onClick={() => { void load(); if (topicsError) loadTopics() }}
            disabled={loading}
          >
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {t('refresh')}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Filter Panel */}
        <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3.5">
            <h2 className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {t('filters')}
            </h2>
            <div className="flex items-center gap-2">
              {!isDefault && items.length > 0 && (
                <Button type="button" size="sm" variant="ghost" className="h-7 rounded-lg text-xs" onClick={clear}>
                  {t('clearFilters')}
                </Button>
              )}
              {data && (
                <Badge tone="slate" aria-live="polite" className="px-3 py-1 font-semibold tabular-nums">
                  {t('count', { n: data.totalElements })}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="grid gap-3.5 md:grid-cols-12 [&_[data-slot=native-select-wrapper]]:w-full">
              <div className="flex flex-col gap-1.5 md:col-span-6">
                <Label htmlFor="exercise-moderator-search" className={fieldLabel}>{t('search')}</Label>
                <div className="relative">
                  <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="exercise-moderator-search"
                    type="search"
                    maxLength={100}
                    className={cn('h-9 rounded-lg bg-background/70 pl-10', touch)}
                    placeholder={t('searchPlaceholder')}
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5 md:col-span-3">
                <Label htmlFor="exercise-moderator-type" className={fieldLabel}>{t('type')}</Label>
                <NativeSelect
                  id="exercise-moderator-type"
                  className={cn('h-9 rounded-lg bg-background/70', touch)}
                  value={filters.type}
                  onChange={e => setFilter({ type: e.target.value as ExerciseType | '' })}
                >
                  <NativeSelectOption value="">{t('all')}</NativeSelectOption>
                  {(Object.keys(typeLabel) as ExerciseType[]).map(type => (
                    <NativeSelectOption key={type} value={type}>{typeLabel[type][language]}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5 md:col-span-3">
                <Label htmlFor="exercise-moderator-topic" className={fieldLabel}>{t('topic')}</Label>
                <NativeSelect
                  id="exercise-moderator-topic"
                  className={cn('h-9 rounded-lg bg-background/70', touch)}
                  value={filters.topicId}
                  onChange={e => setFilter({ topicId: e.target.value })}
                >
                  <NativeSelectOption value="">{t('allTopics')}</NativeSelectOption>
                  {topics.map(o => <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>)}
                </NativeSelect>
              </div>
            </div>

            {topicsError && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-danger">
                <span>{t('loadError')}</span>
                <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={loadTopics}>
                  <RefreshCw />
                  {t('retry')}
                </Button>
              </p>
            )}

            <div className="flex items-center gap-2.5 border-t border-border/70 pt-3.5 max-sm:flex-col max-sm:items-start">
              <span className={cn(fieldLabel, 'w-24 shrink-0')}>{t('status')}</span>
              <div
                role="group"
                aria-label={t('status')}
                className="flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1 max-sm:w-full max-sm:overflow-x-auto sm:flex-wrap"
              >
                {STATUSES.map(value => {
                  const selected = filters.status === value
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFilter({ status: value })}
                      className={cn(
                        'inline-flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        touch,
                        selected ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {statusLabel[value][language]}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </Card>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-3.5 text-sm text-danger">
            <span>{error}</span>
            <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={() => void load()}>
              <RefreshCw />
              {t('retry')}
            </Button>
          </div>
        )}

        {/* Exercises Queue List */}
        <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-border/80 px-5 py-4 sm:px-6">
            <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
            <h2 className="text-base font-bold tracking-tight text-foreground">{t('list')}</h2>
          </div>

          {loading && !data ? (
            <div aria-busy="true" aria-label={t('loading')} className="flex flex-col divide-y divide-border/70">
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className="flex gap-4 px-6 py-4">
                  <Skeleton className="size-11 rounded-xl" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-64 max-w-full" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && !data ? null : !items.length ? (
            isDefault ? (
              <EmptyState className="m-6" icon={ClipboardCheck} title={t('empty')} />
            ) : (
              <EmptyState
                className="m-6"
                icon={Search}
                title={t('noMatch')}
                action={<Button variant="outline" className={cn('rounded-full', touch)} onClick={clear}>{t('clearFilters')}</Button>}
              />
            )
          ) : (
            <ul className={cn('m-0 flex list-none flex-col divide-y divide-border/70 p-0 transition-opacity', loading && 'opacity-60')}>
              {items.map(({ set, author, authorEligible }) => (
                <li
                  key={set.id}
                  className={cn(
                    'group relative flex flex-wrap items-start gap-4 border-l-3 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-nowrap sm:px-6',
                    ATTENTION[set.status] ?? 'border-l-transparent',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'hidden size-11 shrink-0 items-center justify-center rounded-xl border sm:flex',
                      set.type === 'FLASHCARD'
                        ? 'border-primary-soft-border bg-primary-soft text-accent-text'
                        : 'border-tone-blue-border bg-tone-blue-bg text-tone-blue-fg',
                    )}
                  >
                    {set.type === 'FLASHCARD' ? <Layers className="size-4" /> : <ListChecks className="size-4" />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 max-sm:basis-full">
                    <Link
                      to={`/moderator/exercises/${set.id}`}
                      className="line-clamp-2 font-bold text-foreground transition-colors outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:text-accent-text focus-visible:underline"
                    >
                      {set.title}
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <UserAvatar name={author.fullName} url={author.avatarUrl} className="size-5" />
                        {author.fullName}
                      </span>
                      <Badge tone="slate">{typeLabel[set.type][language]}</Badge>
                      <Badge tone="slate">{difficultyLabel[set.difficulty][language]}</Badge>
                      <Badge tone="slate" className="max-w-full whitespace-normal">{set.topic.name}</Badge>
                      <span className="tabular-nums">{t(set.type === 'FLASHCARD' ? 'cards' : 'questions', { n: set.questionCount })}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {t('submitted', { date: formatDate(set.updatedAt, language, true) })}
                      </span>
                      {set.aiAssisted && (
                        <Badge tone="purple">
                          <Sparkles aria-hidden className="size-3" />
                          {t('aiUsed')}
                        </Badge>
                      )}
                    </span>
                    {!authorEligible && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-tone-rose-fg">
                        <AlertTriangle aria-hidden className="size-3.5" />
                        {t('ineligible')}
                      </span>
                    )}
                  </div>
                  <Badge tone={exerciseTone(set.status)} className="shrink-0">
                    {statusLabel[set.status][language]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}

          {!!data?.totalElements && (
            <div className="border-t border-border/80 px-5 py-4 sm:px-6">
              <AdminPagination language={language} page={page} size={SIZE} total={data.totalElements} loading={loading} onPageChange={setPage} />
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
