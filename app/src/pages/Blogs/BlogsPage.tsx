import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowDownUp, BookOpen, Code2, Cpu, Database, FileStack, FileText, Globe, Heart, Layers, LayoutGrid, RefreshCw, Search, Tag, Terminal, X } from 'lucide-react'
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
import { ArticleCard } from '../../components/articles/ArticleCard'
import { TopicIcon } from '../Admin/topicIcons'
import { readerErrorText, readerText } from '../../data/articleI18n'
import { publicArticles, readerFilter, readerSearch } from '../../services/articleService'
import type { ArticleOption, Page, PublicArticleSummary, ReaderFilter } from '../../types/articles'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const GRID = 'grid list-none gap-6 sm:grid-cols-2 xl:grid-cols-3'

/** Reader list. The URL is the only filter/page state: every committed change pushes one history entry. */
export function BlogsPage({ language = 'vi', canSave = true }: { language?: Language; canSave?: boolean }) {
  const t = readerText(language)
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const filter = readerFilter(params)
  // Canonical query (no empty/default/unknown params): drives loading, “filtered” and, once replaced, the URL itself.
  const search = readerSearch(filter).toString()
  useEffect(() => { if (params.toString() !== search) setParams(search, { replace: true }) }, [params, search, setParams])
  const [keyword, setKeyword] = useState(filter.keyword)
  const [data, setData] = useState<Page<PublicArticleSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [options, setOptions] = useState<{ topics: ArticleOption[]; tags: ArticleOption[] } | null>(null)
  const [optionsError, setOptionsError] = useState(false)
  // Only the newest list request may update the page (Back/Forward can fire requests faster than they answer).
  const latest = useRef(0)

  // Mount and Back/Forward: the input follows the committed keyword.
  useEffect(() => { setKeyword(filter.keyword) }, [filter.keyword])

  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true); setError('')
    try {
      const result = await publicArticles.list(readerFilter(new URLSearchParams(search)))
      if (id === latest.current) setData(result)
    } catch (e) {
      if (id === latest.current) { setData(null); setError(readerErrorText(e, language, t('loadError'))) }
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [search, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])

  const loadOptions = useCallback(() => {
    setOptionsError(false)
    publicArticles.options().then(result => setOptions({ topics: result.topics.content, tags: result.tags.content })).catch(() => setOptionsError(true))
  }, [])
  useEffect(loadOptions, [loadOptions])

  // A shrunken result set (articles hidden meanwhile) leaves the page past the end: go to the last page instead of an empty one.
  useEffect(() => {
    if (data && !data.content.length && filter.page > 0 && data.totalPages > 0) setParams(readerSearch({ ...filter, page: data.totalPages - 1 }), { replace: true })
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (patch: Partial<ReaderFilter>) => setParams(readerSearch({ ...filter, page: 0, ...patch }))
  const submit = (event: FormEvent) => { event.preventDefault(); commit({ keyword }) }
  // Live search like the interview list: 250 ms after the last key; replace so typing leaves one history entry.
  useEffect(() => {
    if (keyword.trim() === filter.keyword) return
    const timer = window.setTimeout(() => setParams(readerSearch({ ...filter, page: 0, keyword }), { replace: true }), 250)
    return () => window.clearTimeout(timer)
  }, [keyword]) // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = search !== ''
  const from = location.pathname + location.search

  return <main className="tw-page flex min-w-0 flex-1 flex-col">
    <PageHero
      compact
      kicker={t('kicker')}
      kickerIcon={FileText}
      title={language === 'vi' ? <>Bài <span className="text-accent-text">viết</span></> : t('title')}
      subtitle={t('subtitle')}
      stats={[
        { icon: FileStack, value: data ? data.totalElements : null, label: language === 'vi' ? 'Bài viết' : 'Articles' },
        { icon: Layers, value: options ? options.topics.length : null, label: language === 'vi' ? 'Chủ đề' : 'Topics' },
      ]}
      floating={[
        <HeroFloatIcon icon={Code2} />,
        <HeroFloatIcon icon={Database} />,
        <HeroFloatIcon icon={Terminal} />,
        <HeroFloatIcon icon={Globe} />,
        <HeroFloatIcon icon={Cpu} />,
        <HeroFloatIcon icon={BookOpen} />,
      ]}
      actions={canSave ? (
        <Button asChild variant="outline" size="sm" className={cn('rounded-full px-4', touch)}>
          <Link to="/me/saved-articles"><Heart className="text-accent-text" aria-hidden />{t('savedTitle')}</Link>
        </Button>
      ) : undefined}
    />

    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <Card className="gap-3.5 rounded-2xl p-4 sm:p-5">
        <h2 className="sr-only">{t('filters')}</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <form role="search" onSubmit={submit} className="relative w-full sm:min-w-56 sm:flex-1">
            <Label htmlFor="reader-search" className="sr-only">{t('search')}</Label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input id="reader-search" type="search" enterKeyHint="search" maxLength={255} value={keyword} onChange={e => setKeyword(e.target.value)} placeholder={t('searchPlaceholder')}
              className={cn('h-9 rounded-lg bg-background pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden', touch)} />
            {keyword && <button type="button" aria-label={t('clearSearch')} onClick={() => { setKeyword(''); commit({ keyword: '' }) }}
              className={cn('absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground', touch)}><X className="size-4" aria-hidden /></button>}
          </form>
          <div className="relative min-w-36 flex-1 sm:flex-none [&>[data-slot=native-select-wrapper]]:w-full">
            <Label htmlFor="reader-tag" className="sr-only">{t('tag')}</Label>
            <Tag className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <NativeSelect id="reader-tag" className={cn('h-9 w-full rounded-lg bg-background pl-9 sm:w-44', touch)} value={filter.tagId} onChange={e => commit({ tagId: e.target.value })}>
              <NativeSelectOption value="">{t('allTags')}</NativeSelectOption>
              {options?.tags.map(tag => <NativeSelectOption key={tag.id} value={tag.id}>{tag.name}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="relative min-w-36 flex-1 sm:flex-none [&>[data-slot=native-select-wrapper]]:w-full">
            <Label htmlFor="reader-sort" className="sr-only">{t('sort')}</Label>
            <ArrowDownUp className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <NativeSelect id="reader-sort" className={cn('h-9 w-full rounded-lg bg-background pl-9 sm:w-38', touch)} value={filter.sort} onChange={e => commit({ sort: e.target.value as ReaderFilter['sort'] })}>
              <NativeSelectOption value="NEWEST">{t('newest')}</NativeSelectOption>
              <NativeSelectOption value="OLDEST">{t('oldest')}</NativeSelectOption>
            </NativeSelect>
          </div>
          {data && <Badge variant="secondary" className="h-9 rounded-lg px-3 text-xs font-medium text-muted-foreground"><FileStack aria-hidden />{t('count', { n: data.totalElements })}</Badge>}
        </div>

        <div role="group" aria-label={t('topics')} className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-border pt-3 pb-1.5">
          {[{ id: '', name: t('allTopics') }, ...(options?.topics ?? [])].map(topic => {
            const selected = filter.topicId === topic.id
            return <button key={topic.id || 'all'} type="button" aria-pressed={selected} onClick={() => commit({ topicId: topic.id })}
              className={cn('inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring', touch,
                selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground')}>
              {topic.id ? <TopicIcon compact icon={topic.icon} name={topic.name} className="size-3.5" /> : <LayoutGrid className="size-3.5" aria-hidden />}{topic.name}
            </button>
          })}
        </div>

        {optionsError && <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger">{t('optionsError')}
          <Button type="button" variant="outline" size="sm" className={touch} onClick={loadOptions}><RefreshCw aria-hidden />{t('retry')}</Button></p>}
      </Card>

      {error
        ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => void load()}><RefreshCw aria-hidden />{t('retry')}</Button>
          </div>
        : loading && !data
          ? <ul role="status" aria-label={t('loading')} className={GRID}>{Array.from({ length: 9 }, (_, i) => <li key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
              <Skeleton className="aspect-[16/10] rounded-none" /><div className="flex flex-col gap-2.5 p-5"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-5 w-full" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-8 w-full" /></div>
            </li>)}</ul>
          : data && !data.content.length
            ? <EmptyState icon={BookOpen} title={filtered ? t('emptyFiltered') : t('empty')} description={filtered ? t('emptyFilteredText') : t('emptyText')}
                action={filtered && <Button type="button" variant="outline" className={touch} onClick={() => setParams(new URLSearchParams())}>{t('clearFilters')}</Button>} />
            : data && <ul aria-label={t('list')} aria-busy={loading} className={GRID}>{data.content.map(article => <li key={article.id} className="flex min-w-0">
                <ArticleCard article={article} from={from} language={language} canSave={canSave} />
              </li>)}</ul>}

      {data && !error && <Pagination language={language} page={filter.page} totalPages={data.totalPages} loading={loading} onPageChange={page => setParams(readerSearch({ ...filter, page }))} />}
    </div>
  </main>
}
