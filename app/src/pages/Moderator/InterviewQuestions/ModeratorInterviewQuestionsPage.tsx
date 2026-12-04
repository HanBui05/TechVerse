import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays, Inbox, MessageSquareQuote, RefreshCw, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPagination } from '../../Admin/AdminPagination'
import { EmptyState } from '../../../components/EmptyState'
import { UserAvatar } from '../../../components/UserAvatar'
import { fieldLabel, formatDate } from '../../Author/AuthorBlogsPage'
import { interviewLevelTone, interviewStatusTone } from '../../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import {
  MODERATOR_INTERVIEW_STATUSES,
  interviewErrorText,
  interviewLevelLabel,
  interviewStatusLabel,
  moderatorInterviewText,
  type ModeratorInterviewStatusFilter,
} from '../../../data/interviewI18n'
import { moderatorInterviews } from '../../../services/interviewService'
import type { ArticleOption, Page } from '../../../types/articles'
import type { InterviewLevel, InterviewStatus, ModeratorInterviewQuestion } from '../../../types/interview'
import type { Language } from '../../../types/preferences'
import { ModeratorHeader } from '../ModeratorHeader'

const PAGE_SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const LEVELS: InterviewLevel[] = ['EASY', 'MEDIUM', 'HARD']
const ATTENTION: Partial<Record<InterviewStatus, string>> = {
  PENDING: 'border-l-primary',
  CHANGES_REQUESTED: 'border-l-tone-sky-fg',
  HIDDEN: 'border-l-tone-rose-fg',
  REMOVED: 'border-l-tone-rose-fg',
  AUTHOR_HIDDEN: 'border-l-tone-rose-fg',
}

export function ModeratorInterviewQuestionsPage({ language = 'vi' }: { language?: Language }) {
  const t = moderatorInterviewText(language)
  const vi = language === 'vi'
  const [status, setStatus] = useState<ModeratorInterviewStatusFilter>('PENDING')
  const [level, setLevel] = useState<InterviewLevel | ''>('')
  const [topicId, setTopicId] = useState('')
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const [search, setSearch] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<ModeratorInterviewQuestion> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    moderatorInterviews.options().then(setTopics).catch(() => {})
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      setKeyword(search.trim())
      setPage(0)
    }, 300)
    return () => window.clearTimeout(id)
  }, [search])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    moderatorInterviews
      .list({ status, level, topicId: topicId || undefined, keyword: keyword || undefined, page, size: PAGE_SIZE })
      .then(result => {
        if (active) setData(result)
      })
      .catch(e => {
        if (active) setError(interviewErrorText(e, language, t('loadError')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [status, level, topicId, keyword, page, reloadTick, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = data?.content ?? []
  const filtered = status !== 'PENDING' || level !== '' || topicId !== '' || keyword !== ''
  const clear = () => {
    setStatus('PENDING')
    setLevel('')
    setTopicId('')
    setSearch('')
    setKeyword('')
    setPage(0)
  }

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <ModeratorHeader
        section={vi ? 'Câu hỏi phỏng vấn' : 'Interview questions'}
        icon={MessageSquareQuote}
        title={t('heading')}
        description={t('subtitle')}
        activePath="/moderator/interview-questions"
        language={language}
        actions={
          <Button
            variant="outline"
            size="sm"
            className={cn('h-9 rounded-full px-4 font-semibold', touch)}
            onClick={() => setReloadTick(x => x + 1)}
            disabled={loading}
          >
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {vi ? 'Làm mới' : 'Refresh'}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Filter Panel */}
        <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {vi ? 'Bộ lọc' : 'Filters'}
            </span>
            <div className="flex items-center gap-2">
              {filtered && items.length > 0 && (
                <Button variant="ghost" size="sm" className="h-7 rounded-lg text-xs" onClick={clear}>
                  {t('clearFilters')}
                </Button>
              )}
              {data && (
                <Badge tone="slate" aria-live="polite" className="px-3 py-1 font-semibold tabular-nums">
                  {vi ? `${data.totalElements} câu hỏi` : `${data.totalElements} questions`}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_220px] [&_[data-slot=native-select-wrapper]]:w-full">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mod-iq-search" className={fieldLabel}>{t('search')}</Label>
                <div className="relative">
                  <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="mod-iq-search"
                    type="search"
                    value={search}
                    placeholder={t('searchPlaceholder')}
                    className={cn('h-9 rounded-lg bg-background/70 pl-10', touch)}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mod-iq-level" className={fieldLabel}>{t('level')}</Label>
                <NativeSelect
                  id="mod-iq-level"
                  value={level}
                  className={cn('h-9 w-full rounded-lg bg-background/70', touch)}
                  onChange={e => {
                    setLevel(e.target.value as InterviewLevel | '')
                    setPage(0)
                  }}
                >
                  <NativeSelectOption value="">{t('allLevels')}</NativeSelectOption>
                  {LEVELS.map(l => (
                    <NativeSelectOption key={l} value={l}>{interviewLevelLabel[l][language]}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mod-iq-topic" className={fieldLabel}>{t('topic')}</Label>
                <NativeSelect
                  id="mod-iq-topic"
                  value={topicId}
                  className={cn('h-9 w-full rounded-lg bg-background/70', touch)}
                  onChange={e => {
                    setTopicId(e.target.value)
                    setPage(0)
                  }}
                >
                  <NativeSelectOption value="">{t('allTopics')}</NativeSelectOption>
                  {topics.map(topic => (
                    <NativeSelectOption key={topic.id} value={topic.id}>{topic.name}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-t border-border/70 pt-3.5 max-sm:flex-col max-sm:items-start">
              <span className={cn(fieldLabel, 'w-24 shrink-0')}>{t('status')}</span>
              <div
                role="group"
                aria-label={t('status')}
                className="flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1 max-sm:w-full max-sm:overflow-x-auto sm:flex-wrap"
              >
                {MODERATOR_INTERVIEW_STATUSES.map(s => {
                  const selected = status === s
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={selected}
                      className={cn(
                        'inline-flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        touch,
                        selected ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                      )}
                      onClick={() => {
                        setStatus(s)
                        setPage(0)
                      }}
                    >
                      {interviewStatusLabel[s][language]}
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
            <Button size="sm" variant="outline" className={cn('rounded-full', touch)} onClick={() => setReloadTick(x => x + 1)}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        )}

        {/* Question Queue List */}
        <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-border/80 px-5 py-4 sm:px-6">
            <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
            <h2 className="text-base font-bold tracking-tight text-foreground">
              {vi ? 'Danh sách câu hỏi' : 'Question queue'}
            </h2>
          </div>

          {loading && !data ? (
            <div aria-busy="true" aria-label={t('loading')} className="flex flex-col divide-y divide-border/70">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="flex flex-col gap-2 px-6 py-4">
                  <Skeleton className="h-4 w-72 max-w-full" />
                  <Skeleton className="h-3 w-48" />
                </div>
              ))}
            </div>
          ) : error && !data ? null : !items.length ? (
            <EmptyState
              className="m-6"
              icon={Inbox}
              title={t('empty')}
              description={t('emptyHint')}
              action={filtered ? <Button variant="outline" className={cn('rounded-full', touch)} onClick={clear}>{t('clearFilters')}</Button> : undefined}
            />
          ) : (
            <ul className={cn('m-0 flex list-none flex-col divide-y divide-border/70 p-0 transition-opacity', loading && 'opacity-60')}>
              {items.map(({ question: q, author, authorEligible }) => (
                <li
                  key={q.id}
                  className={cn(
                    'group relative flex flex-wrap items-start justify-between gap-3 border-l-3 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-nowrap sm:px-6',
                    ATTENTION[q.status] ?? 'border-l-transparent',
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Link
                      to={`/moderator/interview-questions/${q.id}`}
                      className={cn('line-clamp-2 font-bold text-foreground no-underline transition-colors outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:text-accent-text focus-visible:underline', touch)}
                    >
                      {q.question}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <UserAvatar name={author.fullName} url={author.avatarUrl} className="size-5 text-[10px]" />
                        {author.fullName}
                      </span>
                      <Badge tone={interviewLevelTone(q.level)}>{interviewLevelLabel[q.level][language]}</Badge>
                      <Badge tone="slate">{q.topic.name}</Badge>
                      {q.aiAssisted && (
                        <Badge tone="purple">
                          <Sparkles aria-hidden className="size-3" />
                          {t('aiUsed')}
                        </Badge>
                      )}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {t('updated')} {formatDate(q.updatedAt, language)}
                      </span>
                    </div>
                    {!authorEligible && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-tone-rose-fg">
                        <AlertTriangle aria-hidden className="size-3.5" />
                        {t('ineligible')}
                      </span>
                    )}
                  </div>
                  <Badge tone={interviewStatusTone(q.status)} className="shrink-0">
                    {interviewStatusLabel[q.status][language]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}

          {!!data?.totalElements && (
            <div className="border-t border-border/80 px-5 py-4 sm:px-6">
              <AdminPagination language={language} page={page} size={PAGE_SIZE} total={data.totalElements} loading={loading} onPageChange={setPage} />
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
