import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Code2, Cpu, Database, MessageSquare, MessagesSquare, Plus, RefreshCw, Search, Terminal, ThumbsUp, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { Pagination } from '../../components/Pagination'
import { UserAvatar } from '../../components/UserAvatar'
import { HeroFloatIcon, PageHero } from '../../components/layout/PageHero'
import { formatDate } from '../Author/AuthorBlogsPage'
import { forumErrorText, forumText } from '../../data/forumI18n'
import { forumFilter, forumSearch, forumService } from '../../services/forumService'
import type { ArticleOption, Page } from '../../types/articles'
import type { ForumListFilter, ForumQuestionSummary } from '../../types/forum'
import type { Language } from '../../types/preferences'

const PAGE_SIZE = 20
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

export function ForumListPage({
  language = 'vi',
  authenticated = false,
}: {
  language?: Language
  authenticated?: boolean
}) {
  const t = forumText(language)
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = forumFilter(searchParams, authenticated)
  const [keyword, setKeyword] = useState(filter.keyword)
  const [keywordError, setKeywordError] = useState('')
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const [data, setData] = useState<Page<ForumQuestionSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)

  useEffect(() => {
    setKeyword(filter.keyword)
    setKeywordError('')
  }, [filter.keyword])

  useEffect(() => {
    let live = true
    forumService.options().then(
      res => {
        if (live) setTopics(res)
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    forumService
      .listQuestions({ ...filter, size: PAGE_SIZE })
      .then(res => {
        if (live) {
          setData(res)
          setLoading(false)
        }
      })
      .catch(e => {
        if (live) {
          setError(forumErrorText(e, language, 'general', t('loadError')))
          setLoading(false)
        }
      })
    return () => {
      live = false
    }
  }, [filter.topicId, filter.keyword, filter.solved, filter.mine, filter.page, authenticated, run, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch: Partial<ForumListFilter>) => {
    setSearchParams(forumSearch({ ...filter, ...patch, page: patch.page ?? 0 }, authenticated), { replace: true })
  }

  const submitSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = keyword.trim()
    if (trimmed.length === 1 || trimmed.length > 100) {
      setKeywordError(t('keywordLength'))
      return
    }
    setKeywordError('')
    update({ keyword: trimmed })
  }

  const filtered = Boolean(filter.topicId || filter.keyword || filter.solved || filter.mine)
  const clear = () => {
    setKeyword('')
    setKeywordError('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const items = data?.content ?? []

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <PageHero
        compact
        kicker={language === 'vi' ? 'Cộng đồng hỏi đáp' : 'Community Q&A'}
        kickerIcon={MessagesSquare}
        title={language === 'vi' ? <>Hỏi <span className="text-accent-text">đáp</span></> : t('heading')}
        subtitle={t('subtitle')}
        stats={[
          { icon: MessagesSquare, value: data ? data.totalElements : null, label: language === 'vi' ? 'Câu hỏi' : 'Questions' },
          { icon: Users, value: topics.length || null, label: language === 'vi' ? 'Chủ đề' : 'Topics' },
        ]}
        floating={[
          <HeroFloatIcon icon={MessagesSquare} />,
          <HeroFloatIcon icon={Code2} />,
          <HeroFloatIcon icon={Database} />,
          <HeroFloatIcon icon={Terminal} />,
          <HeroFloatIcon icon={Cpu} />,
          <HeroFloatIcon icon={Users} />,
        ]}
        actions={
          <Button asChild className={`rounded-full px-5 font-semibold ${touch}`}>
            <Link to="/forum/new">
              <Plus aria-hidden />
              {t('askQuestion')}
            </Link>
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <Card className="gap-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={t('heading')} className="flex flex-wrap gap-2">
              {(
                [
                  ['', 'filterAll'],
                  ['false', 'filterUnsolved'],
                  ['true', 'filterSolved'],
                ] as const
              ).map(([val, labelKey]) => (
                <Button
                  key={labelKey}
                  type="button"
                  size="sm"
                  variant={filter.solved === val ? 'default' : 'outline'}
                  aria-pressed={filter.solved === val}
                  className={`rounded-full px-3.5 ${touch}`}
                  onClick={() => update({ solved: val })}
                >
                  {t(labelKey)}
                </Button>
              ))}

              {authenticated && (
                <Button
                  type="button"
                  size="sm"
                  variant={filter.mine ? 'default' : 'outline'}
                  aria-pressed={filter.mine}
                  className={`rounded-full px-3.5 ${touch}`}
                  onClick={() => update({ mine: !filter.mine })}
                >
                  {t('filterMine')}
                </Button>
              )}
            </div>
          </div>

          <form
            role="search"
            onSubmit={submitSearch}
            className="flex flex-wrap items-start gap-2.5 border-t border-border pt-3.5"
          >
            <div className="flex w-full flex-col gap-1 sm:min-w-56 sm:flex-1">
              <Label htmlFor="forum-search" className="sr-only">{t('search')}</Label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="forum-search"
                  type="search"
                  value={keyword}
                  placeholder={t('searchPlaceholder')}
                  aria-invalid={Boolean(keywordError)}
                  className={`h-9 rounded-lg bg-background pl-10 ${touch}`}
                  onChange={e => {
                    setKeyword(e.target.value)
                    if (keywordError) setKeywordError('')
                    if (e.target.value.trim() === '' && filter.keyword !== '') {
                      update({ keyword: '' })
                    }
                  }}
                />
              </div>
              {keywordError && <p role="alert" className="text-xs text-danger">{keywordError}</p>}
            </div>

            <div className="min-w-44 flex-1 sm:flex-none">
              <Label htmlFor="forum-topic" className="sr-only">{t('topic')}</Label>
              <NativeSelect
                id="forum-topic"
                value={filter.topicId}
                className={`h-9 w-full rounded-lg bg-background sm:w-48 ${touch}`}
                onChange={e => update({ topicId: e.target.value })}
              >
                <NativeSelectOption value="">{t('allTopics')}</NativeSelectOption>
                {topics.map(o => (
                  <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>

            <Button type="submit" variant="outline" size="sm" className={`h-9 rounded-lg px-4 ${touch}`}>
              <Search aria-hidden />
              {t('search')}
            </Button>

            {filtered && (
              <Button type="button" variant="ghost" size="sm" className={`h-9 rounded-lg ${touch}`} onClick={clear}>
                {t('clearFilters')}
              </Button>
            )}
          </form>
        </Card>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger"
          >
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}>
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        )}

        {loading && !data ? (
          <div role="status" aria-label={t('loading')} className="flex flex-col gap-3">
            {[0, 1, 2, 3].map(i => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
        ) : data && items.length === 0 ? (
          <EmptyState
            icon={filtered ? Search : MessagesSquare}
            title={t('emptyQuestions')}
            action={
              filtered ? (
                <Button type="button" variant="outline" className={touch} onClick={clear}>
                  {t('clearFilters')}
                </Button>
              ) : (
                <Button asChild className={touch}>
                  <Link to="/forum/new">
                    <Plus aria-hidden />
                    {t('askQuestion')}
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          data && (
            <>
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {items.map(item => (
                  <li key={item.id}>
                    <Card className="group gap-3 rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:shadow-none">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <div className="flex shrink-0 items-center gap-2 sm:w-28 sm:flex-col sm:items-stretch">
                          <span
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold tabular-nums ${
                              item.solved
                                ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg'
                                : 'border-border bg-background text-muted-foreground'
                            }`}
                          >
                            <MessageSquare aria-hidden className="size-3.5" />
                            {t('answersCount', { n: item.answerCount })}
                          </span>
                          <span className="inline-flex items-center justify-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                            <ThumbsUp aria-hidden className="size-3.5" />
                            {item.reactionCount}
                          </span>
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.solved && (
                              <Badge tone="green">
                                <CheckCircle2 aria-hidden className="size-3.5" />
                                {t('solved')}
                              </Badge>
                            )}
                            <Badge className="border-primary-soft-border bg-primary-soft font-medium text-accent-text">
                              {item.topic.name}
                            </Badge>
                          </div>

                          <Link
                            to={`/forum/${item.id}`}
                            className="text-base font-bold leading-snug text-foreground no-underline transition-colors group-hover:text-accent-text [overflow-wrap:anywhere] sm:text-lg"
                          >
                            {item.title}
                          </Link>

                          {item.excerpt && (
                            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                              {item.excerpt}
                            </p>
                          )}

                          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                <UserAvatar name={item.author.fullName} url={item.author.avatarUrl} className="size-5 text-[10px]" />
                                {item.author.fullName}
                              </span>
                              <span>· {formatDate(item.createdAt, language)}</span>
                              {item.editedAt && <span>· {t('edited')}</span>}
                            </div>
                            <Link to={`/forum/${item.id}`} className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline">
                              {language === 'vi' ? 'Xem chi tiết' : 'View details'}
                              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>

              <Pagination
                language={language}
                page={data.page}
                totalPages={data.totalPages}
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
