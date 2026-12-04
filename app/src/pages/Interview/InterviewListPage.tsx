import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Dumbbell, Lightbulb, MessageSquareQuote, RefreshCw, RotateCcw, Search, X } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPagination } from '../Admin/AdminPagination'
import { SaveToggle } from '../../components/articles/ArticleSaveButton'
import { EmptyState } from '../../components/EmptyState'
import { TopicIcon, useBrandIcons } from '../Admin/topicIcons'
import { interviewLevelTone } from '../Author/InterviewQuestions/AuthorInterviewQuestionsPage'
import { fieldLabel } from '../Author/AuthorBlogsPage'
import {
  interviewLevelLabel,
  learnerInterviewErrorText,
  learnerInterviewText,
} from '../../data/interviewI18n'
import { interviewFilter, interviewSearch, publicInterviews } from '../../services/interviewService'
import type { ArticleOption, Page } from '../../types/articles'
import type { InterviewFilter, InterviewLevel, InterviewMarkFilter, PublishedInterviewQuestion } from '../../types/interview'
import type { Language } from '../../types/preferences'

const PAGE_SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const LEVELS: InterviewLevel[] = ['EASY', 'MEDIUM', 'HARD']
const MARKS: { value: InterviewMarkFilter | ''; key: 'filterAll' | 'filterSaved' | 'filterReviewed' }[] = [
  { value: '', key: 'filterAll' },
  { value: 'SAVED', key: 'filterSaved' },
  { value: 'REVIEWED', key: 'filterReviewed' },
]

function InterviewCardSaveButton({
  questionId,
  initial,
  language,
  onSavedChange,
}: {
  questionId: string
  initial: boolean
  language: Language
  onSavedChange?: (saved: boolean) => void
}) {
  const t = learnerInterviewText(language)
  const confirmed = useRef(initial)
  const desired = useRef(initial)
  const busy = useRef(false)
  const [saved, setShown] = useState(initial)
  const [error, setError] = useState('')

  useEffect(() => {
    confirmed.current = initial
    desired.current = initial
    setShown(initial)
  }, [initial])

  const pump = async () => {
    if (busy.current) return
    busy.current = true
    try {
      while (desired.current !== confirmed.current) {
        const result = await publicInterviews.mark(questionId, { saved: desired.current })
        confirmed.current = result.saved
        onSavedChange?.(result.saved)
      }
    } catch (e) {
      desired.current = confirmed.current
      setShown(confirmed.current)
      setError(learnerInterviewErrorText(e, language, t('loadError')))
    } finally {
      busy.current = false
    }
  }

  const toggle = () => {
    const next = !desired.current
    desired.current = next
    setShown(next)
    setError('')
    void pump()
  }

  return <SaveToggle saved={saved} error={error} onToggle={toggle} language={language} />
}

export function InterviewListPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const t = learnerInterviewText(language)
  const [searchParams, setSearchParams] = useSearchParams()
  const icons = useBrandIcons()
  // Topic logos come from the overview endpoint; without it the cards fall back to initials.
  const [topicIcons, setTopicIcons] = useState<Map<string, string | null>>(new Map())
  useEffect(() => {
    publicInterviews.topics().then(all => setTopicIcons(new Map(all.map(x => [x.id, x.icon])))).catch(() => {})
  }, [])
  const filter = interviewFilter(searchParams, authenticated)
  const [keyword, setKeyword] = useState(filter.keyword)
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const [data, setData] = useState<Page<PublishedInterviewQuestion> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)

  useEffect(() => {
    setKeyword(filter.keyword)
  }, [filter.keyword])

  useEffect(() => {
    let live = true
    publicInterviews.options().then(result => {
      if (live) setTopics(result)
    }, () => {})
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    publicInterviews
      .list({ ...filter, size: PAGE_SIZE })
      .then(result => {
        if (live) {
          setData(result)
          setLoading(false)
        }
      })
      .catch(e => {
        if (live) {
          setError(learnerInterviewErrorText(e, language, t('loadError')))
          setLoading(false)
        }
      })
    return () => {
      live = false
    }
  }, [filter.topicId, filter.level, filter.mark, filter.keyword, filter.page, authenticated, run, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch: Partial<InterviewFilter>) => {
    setSearchParams(interviewSearch({ ...filter, ...patch, page: patch.page ?? 0 }, authenticated), { replace: true })
  }

  useEffect(() => {
    if (keyword.trim() === filter.keyword) return
    const timer = window.setTimeout(() => update({ keyword }), 250)
    return () => window.clearTimeout(timer)
  }, [keyword]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = Boolean(filter.topicId || filter.level || filter.mark || filter.keyword)
  const clear = () => {
    setKeyword('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <section className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/interview"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors pointer-coarse:min-h-11 hover:border-primary/40 hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              {t('backToTopics')}
            </Link>
            <Link
              to="/practice"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3.5 py-1 text-xs font-semibold text-accent-text transition-colors hover:border-primary/40"
            >
              <Dumbbell className="size-3.5" aria-hidden />
              {language === 'vi' ? 'Luyện tập trắc nghiệm' : 'Practice Quizzes'}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <span aria-hidden className="hidden size-12 shrink-0 items-center justify-center rounded-2xl border border-primary-soft-border bg-primary-soft text-accent-text sm:flex">
                <MessageSquareQuote className="size-6" />
              </span>
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{t('allQuestionsHeading')}</h1>
                <p className="max-w-2xl text-sm text-muted-foreground">{t('subtitle')}</p>
              </div>
            </div>
            {data && (
              <span className="inline-flex items-center rounded-full border border-primary-soft-border bg-primary-soft px-3.5 py-1 text-xs font-bold tabular-nums text-accent-text">
                {t('questionsCount', { n: data.totalElements })}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <Card className="gap-4 rounded-2xl p-4 sm:p-5">
          {authenticated && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
              <div role="group" aria-label={t('markFilter')} className="inline-flex rounded-full border border-border bg-muted/60 p-1">
                {MARKS.map(m => (
                  <Button
                    key={m.key}
                    type="button"
                    size="sm"
                    variant={filter.mark === m.value ? 'default' : 'ghost'}
                    aria-pressed={filter.mark === m.value}
                    className={cn('rounded-full px-4', touch)}
                    onClick={() => update({ mark: m.value })}
                  >
                    {t(m.key)}
                  </Button>
                ))}
              </div>
              {filtered && data && data.content.length > 0 && (
                <Button type="button" variant="ghost" size="sm" className={cn('rounded-full text-xs text-muted-foreground hover:text-foreground', touch)} onClick={clear}>
                  <RotateCcw className="size-3.5" aria-hidden />
                  {t('clearFilters')}
                </Button>
              )}
            </div>
          )}

          <form
            role="search"
            aria-label={t('heading')}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[200px_180px_minmax(0,1fr)_auto]"
            onSubmit={e => {
              e.preventDefault()
              update({ keyword })
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iv-topic" className={fieldLabel}>{t('topic')}</Label>
              <NativeSelect
                id="iv-topic"
                value={filter.topicId}
                className={cn('h-9 w-full rounded-lg bg-background', touch)}
                onChange={e => update({ topicId: e.target.value })}
              >
                <NativeSelectOption value="">{t('allTopics')}</NativeSelectOption>
                {topics.map(o => (
                  <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iv-level" className={fieldLabel}>{t('level')}</Label>
              <NativeSelect
                id="iv-level"
                value={filter.level}
                className={cn('h-9 w-full rounded-lg bg-background', touch)}
                onChange={e => update({ level: e.target.value as InterviewFilter['level'] })}
              >
                <NativeSelectOption value="">{t('allLevels')}</NativeSelectOption>
                {LEVELS.map(l => (
                  <NativeSelectOption key={l} value={l}>{interviewLevelLabel[l][language]}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="iv-search" className={fieldLabel}>{t('search')}</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="iv-search"
                  type="search"
                  value={keyword}
                  placeholder={t('searchPlaceholder')}
                  className={cn('h-9 rounded-lg bg-background pr-9 pl-10 [&::-webkit-search-cancel-button]:hidden', touch)}
                  onChange={e => setKeyword(e.target.value)}
                />
                {keyword && (
                  <button
                    type="button"
                    aria-label={t('clearFilters')}
                    onClick={() => { setKeyword(''); update({ keyword: '' }) }}
                    className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </div>

            {!authenticated && filtered && data && data.content.length > 0 && (
              <Button type="button" variant="outline" size="sm" className={cn('h-9 self-end rounded-lg', touch)} onClick={clear}>
                <RotateCcw className="size-3.5" aria-hidden />
                {t('clearFilters')}
              </Button>
            )}
          </form>
        </Card>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        )}

        {loading && !data ? (
          <div role="status" aria-label={t('loading')} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : data && data.content.length === 0 ? (
          <EmptyState
            icon={filtered ? Search : MessageSquareQuote}
            title={t(filtered ? 'noMatch' : 'empty')}
            action={
              filtered ? (
                <Button type="button" variant="outline" className={cn('rounded-full', touch)} onClick={clear}>
                  {t('clearFilters')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          data && (
            <>
              <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {data.content.map(item => (
                  <li key={item.id} className="flex">
                    <Card className="flex h-full w-full flex-col justify-between gap-4 rounded-2xl p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md motion-reduce:transition-none dark:shadow-none">
                      <div className="flex flex-1 flex-col gap-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <TopicIcon icon={topicIcons.get(item.topic.id)} name={item.topic.name} icons={icons} className="size-9 rounded-xl" />
                            <Badge tone={interviewLevelTone(item.level)} className="font-semibold">{interviewLevelLabel[item.level][language]}</Badge>
                            <Badge variant="secondary" className="font-medium text-muted-foreground">{item.topic.name}</Badge>
                            {item.hasHint && (
                              <Badge variant="outline" className="text-muted-foreground">
                                <Lightbulb aria-hidden className="size-3 text-tone-amber-fg" />
                                {t('hasHintBadge')}
                              </Badge>
                            )}
                            {authenticated && item.viewer?.reviewed && (
                              <Badge tone="green">
                                <CheckCircle2 aria-hidden className="size-3" />
                                {t('reviewed')}
                              </Badge>
                            )}
                          </div>
                          {authenticated && (
                            <InterviewCardSaveButton
                              questionId={item.id}
                              initial={item.viewer?.saved ?? false}
                              language={language}
                            />
                          )}
                        </div>

                        <Link
                          to={`/interview/${item.id}`}
                          className="group flex flex-1 flex-col justify-between gap-3 text-foreground no-underline focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <h2 className="line-clamp-3 text-base font-bold leading-snug transition-colors group-hover:text-accent-text [overflow-wrap:anywhere]">
                            {item.question}
                          </h2>
                          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/80 pt-3">
                            <span className="truncate text-xs text-muted-foreground">{t('by', { name: item.author.fullName })}</span>
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent-text">
                              {language === 'vi' ? 'Luyện câu này' : 'Practice'}
                              <ArrowRight aria-hidden className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </Link>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
              <AdminPagination
                language={language}
                page={data.page}
                size={data.size}
                total={data.totalElements}
                loading={loading}
                onPageChange={page => update({ page })}
              />
            </>
          )
        )}
      </div>
    </main>
  )
}
