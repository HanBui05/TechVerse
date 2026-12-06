import { useCallback, useEffect, useRef, useState } from 'react'
import { cloudImage } from '@/lib/utils'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays, ClipboardCheck, FileText, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { EmptyState } from '../../components/EmptyState'
import { UserAvatar } from '../../components/UserAvatar'
import { ArticleStatusBadges } from '../../components/articles/ArticleStatusBadges'
import { AdminPagination } from '../Admin/AdminPagination'
import { moderatorErrorText, moderatorPublicationLabel, moderatorText, moderatorWorkflowLabel } from '../../data/articleI18n'
import { moderatorArticles } from '../../services/articleService'
import type { ArticleAuthor, ArticleOption, ModeratorArticleFilter, ModeratorArticleSummary, Page, PublicationStatus, WorkflowStatus } from '../../types/articles'
import type { Language } from '../../types/preferences'
import { fieldLabel, formatDate } from '../Author/AuthorBlogsPage'
import { ArticleStats, useArticleStats } from './ArticleStats'
import { ModeratorHeader } from './ModeratorHeader'

const SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const WORKFLOWS: WorkflowStatus[] = ['PENDING', 'CHANGES_REQUESTED', 'PUBLISHED', 'DRAFT']
const PUBLICATIONS: PublicationStatus[] = ['UNPUBLISHED', 'PUBLISHED', 'AUTHOR_HIDDEN', 'HIDDEN', 'REMOVED']
const SORTS = { newest: 'CREATED_AT:DESC', oldest: 'CREATED_AT:ASC', recentlyEdited: 'UPDATED_AT:DESC', titleAz: 'TITLE:ASC' } as const
const ATTENTION: Partial<Record<string, string>> = {
  PENDING: 'border-l-primary',
  CHANGES_REQUESTED: 'border-l-tone-sky-fg',
  HIDDEN: 'border-l-tone-rose-fg',
  REMOVED: 'border-l-tone-rose-fg',
  AUTHOR_HIDDEN: 'border-l-tone-rose-fg',
}
// The queue is the default view (wireframe 2b-1); “Clear filters” returns here.
const DEFAULT = {
  workflowStatus: 'PENDING' as WorkflowStatus | '',
  publicationStatus: '' as PublicationStatus | '',
  topicId: '',
  tagId: '',
  from: '',
  to: '',
  sort: SORTS.newest as string,
  author: null as ArticleAuthor | null,
}
// Date inputs are local days; the API takes instants (whole first day to the end of the last day).
const instant = (day: string, end = false) => day ? new Date(`${day}T${end ? '23:59:59.999' : '00:00:00'}`).toISOString() : ''

export function ModeratorArticlesPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = moderatorText(language)
  const vi = language === 'vi'
  const [filters, setFilters] = useState(DEFAULT)
  const [keyword, setKeyword] = useState('')
  const query = useDebouncedValue(keyword.trim())
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<ModeratorArticleSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [options, setOptions] = useState<{ topics: ArticleOption[]; tags: ArticleOption[] }>({ topics: [], tags: [] })
  const [optionsError, setOptionsError] = useState(false)
  const [stats, loadStats] = useArticleStats()
  const datesInvalid = Boolean(filters.from && filters.to && filters.from > filters.to)
  // Only the newest list request may update the page; an older search answering late must not overwrite it.
  const latest = useRef(0)

  const load = useCallback(async () => {
    if (datesInvalid) return
    const id = ++latest.current
    setLoading(true)
    setError('')
    const [sortBy, direction] = filters.sort.split(':') as [ModeratorArticleFilter['sortBy'], ModeratorArticleFilter['direction']]
    try {
      const result = await moderatorArticles.list({
        page,
        size: SIZE,
        keyword: query,
        workflowStatus: filters.workflowStatus,
        publicationStatus: filters.publicationStatus,
        topicId: filters.topicId,
        tagId: filters.tagId,
        authorId: filters.author?.id ?? '',
        createdFrom: instant(filters.from),
        createdTo: instant(filters.to, true),
        sortBy,
        direction,
      })
      if (id !== latest.current) return
      // The queue can shrink under the moderator (others review): fall back to the last existing page.
      if (page > 0 && page >= result.totalPages) { setPage(Math.max(0, result.totalPages - 1)); return }
      setData(result)
    } catch (e) {
      if (id === latest.current) setError(moderatorErrorText(e, language, t('loadError')))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [filters, page, query, language, datesInvalid]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])
  useEffect(() => { setPage(0) }, [query])

  const loadOptions = useCallback(() => {
    setOptionsError(false)
    moderatorArticles.options().then(o => setOptions({ topics: o.topics.content, tags: o.tags.content }), () => setOptionsError(true))
  }, [])
  useEffect(() => { loadOptions() }, [loadOptions])

  const setFilter = (next: Partial<typeof DEFAULT>) => { setFilters(old => ({ ...old, ...next })); setPage(0) }
  const isDefault = !query && (Object.keys(DEFAULT) as (keyof typeof DEFAULT)[]).every(key => filters[key] === DEFAULT[key])
  const clear = () => { setKeyword(''); setFilter(DEFAULT) }
  const items = data?.content ?? []

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <ModeratorHeader
        section={vi ? 'Bài viết' : 'Articles'}
        icon={FileText}
        title={t('title')}
        description={t('subtitle')}
        activePath="/moderator/articles"
        language={language}
        actions={
          <Button
            variant="outline"
            size="sm"
            className={cn('h-9 rounded-full px-4 font-semibold', touch)}
            onClick={() => { void load(); loadStats(); if (optionsError) loadOptions() }}
            disabled={loading}
          >
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {t('refresh')}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        <ArticleStats stats={stats} language={language} active={filters} onSelect={filter => setFilter(filter)} />

        {/* Unified Filter Panel */}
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
              <div className="flex flex-col gap-1.5 md:col-span-4">
                <Label htmlFor="moderator-search" className={fieldLabel}>{t('search')}</Label>
                <div className="relative">
                  <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="moderator-search"
                    type="search"
                    maxLength={255}
                    className={cn('h-9 rounded-lg bg-background/70 pl-10', touch)}
                    placeholder={t('searchPlaceholder')}
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                  />
                </div>
              </div>

              {([['topicId', 'topic', 'allTopics', options.topics], ['tagId', 'tag', 'allTags', options.tags]] as const).map(([key, label, all, list]) => (
                <div key={key} className="flex flex-col gap-1.5 md:col-span-2">
                  <Label htmlFor={`moderator-${key}`} className={fieldLabel}>{t(label)}</Label>
                  <NativeSelect
                    id={`moderator-${key}`}
                    className={cn('h-9 rounded-lg bg-background/70', touch)}
                    value={filters[key]}
                    onChange={e => setFilter({ [key]: e.target.value })}
                  >
                    <NativeSelectOption value="">{t(all)}</NativeSelectOption>
                    {list.map(o => <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>)}
                  </NativeSelect>
                </div>
              ))}

              <div className="flex flex-col gap-1.5 md:col-span-4">
                <Label htmlFor="moderator-sort" className={fieldLabel}>{t('sort')}</Label>
                <NativeSelect
                  id="moderator-sort"
                  className={cn('h-9 rounded-lg bg-background/70', touch)}
                  value={filters.sort}
                  onChange={e => setFilter({ sort: e.target.value })}
                >
                  {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map(key => (
                    <NativeSelectOption key={key} value={SORTS[key]}>{t(key)}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              {(['from', 'to'] as const).map(key => (
                <div key={key} className="flex flex-col gap-1.5 md:col-span-3">
                  <Label htmlFor={`moderator-${key}`} className={fieldLabel}>{t(key)}</Label>
                  <Input
                    id={`moderator-${key}`}
                    type="date"
                    className={cn('h-9 rounded-lg bg-background/70', touch)}
                    value={filters[key]}
                    aria-invalid={datesInvalid}
                    aria-describedby={datesInvalid ? 'moderator-dates' : undefined}
                    onChange={e => setFilter({ [key]: e.target.value })}
                  />
                </div>
              ))}

              {filters.author && (
                <div className="flex items-end md:col-span-6">
                  <Badge tone="amber" className="min-h-9 gap-2 rounded-full pr-1 pl-3 font-semibold">
                    {t('authorChip', { name: filters.author.fullName })}
                    <button
                      type="button"
                      aria-label={t('removeAuthor', { name: filters.author.fullName })}
                      onClick={() => setFilter({ author: null })}
                      className={cn('inline-flex size-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-current hover:bg-muted', touch)}
                    >
                      <X className="size-3.5" />
                    </button>
                  </Badge>
                </div>
              )}
            </div>

            {optionsError && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-danger">
                <span>{t('optionsError')}</span>
                <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={loadOptions}>
                  <RefreshCw />
                  {t('retry')}
                </Button>
              </p>
            )}
            {datesInvalid && <p id="moderator-dates" className="text-sm font-medium text-danger">{t('dateInvalid')}</p>}

            {/* Two-axis Segmented Filter Strips */}
            <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3.5">
              {([['workflowFilter', 'workflowStatus', WORKFLOWS, moderatorWorkflowLabel], ['publicationFilter', 'publicationStatus', PUBLICATIONS, moderatorPublicationLabel]] as const).map(([label, key, values, labels]) => (
                <div key={key} className="flex items-center gap-2.5 max-sm:flex-col max-sm:items-start">
                  <span className={cn(fieldLabel, 'w-24 shrink-0')}>{t(label)}</span>
                  <div
                    role="group"
                    aria-label={t(label)}
                    className="flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1 max-sm:w-full max-sm:overflow-x-auto sm:flex-wrap"
                  >
                    {(['', ...values] as string[]).map(value => {
                      const activeChip = filters[key] === value
                      return (
                        <button
                          key={value || 'all'}
                          type="button"
                          aria-pressed={activeChip}
                          onClick={() => setFilter({ [key]: value })}
                          className={cn(
                            'inline-flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            touch,
                            activeChip ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {value ? (labels as Record<string, { vi: string; en: string }>)[value][language] : t('all')}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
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

        {/* Articles Queue List */}
        <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
              <h2 className="text-base font-bold tracking-tight text-foreground">{t('list')}</h2>
            </div>
          </div>

          {loading && !data ? (
            <div aria-busy="true" aria-label={t('loading')} className="flex flex-col divide-y divide-border/70">
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className="flex gap-4 px-6 py-4">
                  <Skeleton className="h-11 w-16 rounded-lg" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-64 max-w-full" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && !data ? null : !items.length ? (
            isDefault ? (
              <EmptyState className="m-6" icon={ClipboardCheck} title={t('noPending')} />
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
              {items.map(item => (
                <li
                  key={item.id}
                  className={cn(
                    'group relative flex flex-wrap items-start gap-4 border-l-3 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-nowrap sm:px-6',
                    ATTENTION[item.publicationStatus] ?? ATTENTION[item.workflowStatus] ?? 'border-l-transparent',
                  )}
                >
                  {item.coverImageUrl ? (
                    <img src={cloudImage(item.coverImageUrl, 160)} alt="" className="hidden h-12 w-18 shrink-0 rounded-lg border border-border object-cover sm:block" />
                  ) : (
                    <span aria-hidden className="hidden h-12 w-18 shrink-0 items-center justify-center rounded-lg border border-primary-soft-border bg-primary-soft text-accent-text sm:flex">
                      <FileText className="size-4" />
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 max-sm:basis-full">
                    {/* The title link stretches over the whole row; the author button sits above it. */}
                    <Link
                      to={`/moderator/articles/${item.id}`}
                      className="line-clamp-2 font-bold text-foreground transition-colors outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:text-accent-text focus-visible:underline"
                    >
                      {item.title}
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      <button
                        type="button"
                        aria-label={t('filterByAuthor', { name: item.author.fullName })}
                        onClick={() => setFilter({ author: item.author })}
                        className={cn('relative z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent p-0 text-xs font-semibold text-foreground hover:text-accent-text hover:underline focus-visible:ring-2 focus-visible:ring-ring', touch)}
                      >
                        <UserAvatar name={item.author.fullName} url={item.author.avatarUrl} className="size-5" />
                        {item.author.fullName}
                      </button>
                      <Badge tone="slate" className="max-w-full whitespace-normal">{item.topic.name}</Badge>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {t('submitted', { date: formatDate(item.updatedAt, language) })}
                      </span>
                    </span>
                    {!item.authorEligible && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-tone-rose-fg">
                        <AlertTriangle aria-hidden className="size-3.5" />
                        {t('ineligible')}
                      </span>
                    )}
                  </div>
                  <ArticleStatusBadges article={item} language={language} moderator className="sm:max-w-72 sm:justify-end" />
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
