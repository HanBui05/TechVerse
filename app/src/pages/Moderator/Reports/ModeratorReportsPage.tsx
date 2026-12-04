import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRight,
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Inbox,
  Lock,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '../../../components/EmptyState'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { Pagination } from '../../../components/Pagination'
import { UserAvatar } from '../../../components/UserAvatar'
import { fieldLabel, formatDate } from '../../Author/AuthorBlogsPage'
import { ConversationMessageThread } from '../../Messages/MessagesPage'
import {
  REPORT_REASONS,
  forumErrorText,
  isReportAlreadyHandled,
  moderatorReportText,
  reportReasonLabel,
  reportStatusLabel,
} from '../../../data/forumI18n'
import { messagingErrorText } from '../../../data/messagingI18n'
import { ApiError } from '../../../services/api/client'
import {
  moderatorReportService,
  moderatorReportsFilter,
  moderatorReportsSearch,
  validateModerationNote,
} from '../../../services/forumService'
import { mergeMessagesBySeq, messagingService } from '../../../services/messagingService'
import type { Page } from '../../../types/articles'
import type {
  ModeratedConversation,
  ModeratedForumPost,
  ModeratorReportItem,
  ModeratorReportsFilter,
  ModeratorReportsTab,
  ReportReason,
  ReportResolveAction,
  ReportStatus,
  ReportTargetType,
} from '../../../types/forum'
import type { ConversationMessage, LockedConversationItem } from '../../../types/messaging'
import type { Language } from '../../../types/preferences'
import { ModeratorHeader } from '../ModeratorHeader'

const PAGE_SIZE = 20
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

const REASON_TONE: Record<ReportReason, BadgeTone> = {
  SPAM: 'amber',
  INAPPROPRIATE: 'rose',
  COPYRIGHT: 'purple',
  MISLEADING: 'sky',
  OTHER: 'slate',
}

const STATUS_TONE: Record<ReportStatus, BadgeTone> = {
  OPEN: 'amber',
  ACTIONED: 'rose',
  DISMISSED: 'slate',
}

function CollapsibleMarkdown({ content, language }: { content: string; language: Language }) {
  const t = moderatorReportText(language)
  const isLong = content.length > 360 || content.split('\n').length > 6
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <div className={!expanded && isLong ? 'max-h-36 overflow-hidden' : ''}>
        <MarkdownContent content={content} language={language} imageAllowed={() => false} />
      </div>
      {isLong && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn('self-start rounded-lg text-xs text-accent-text', touch)}
          onClick={() => setExpanded(v => !v)}
        >
          {expanded ? t('collapseContent') : t('expandContent')}
        </Button>
      )}
    </div>
  )
}

type ViewerModalTarget = {
  conversation: ModeratedConversation
  reportItem?: ModeratorReportItem
  fromLockedList?: boolean
}

export function ModeratorReportsPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = moderatorReportText(language)
  const vi = language === 'vi'
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = moderatorReportsFilter(searchParams)
  const targetType: ReportTargetType = filter.targetType ?? 'FORUM_POST'

  const [reportsData, setReportsData] = useState<Page<ModeratorReportItem> | null>(null)
  const [hiddenData, setHiddenData] = useState<Page<ModeratedForumPost> | null>(null)
  const [lockedConversations, setLockedConversations] = useState<ModeratedConversation[]>([])
  const [lockedPage, setLockedPage] = useState(0)
  const [lockedTotalPages, setLockedTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [staleMessage, setStaleMessage] = useState('')
  const [message, setMessage] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const latestRequest = useRef(0)
  // Data is shown only for the filter it was loaded for, so a tab switch never shows another tab's rows or actions.
  const filterKey = [filter.tab, targetType, filter.status, filter.reason, filter.page].join('|')
  const [loadedKey, setLoadedKey] = useState('')

  // Modal state for resolving a report, restoring a hidden post, or unlocking a conversation
  const [dialog, setDialog] = useState<
    | { kind: 'resolve'; item: ModeratorReportItem; action: ReportResolveAction }
    | { kind: 'restore'; post: ModeratedForumPost }
    | { kind: 'unlock'; conversation: ModeratedConversation }
    | null
  >(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [busy, setBusy] = useState(false)

  // Read-only conversation message viewer Modal state
  const [viewerTarget, setViewerTarget] = useState<ViewerModalTarget | null>(null)
  const [sheetMessages, setSheetMessages] = useState<ConversationMessage[]>([])
  const [sheetHasMore, setSheetHasMore] = useState(false)
  const [sheetLoading, setSheetLoading] = useState(false)
  const [sheetLoadingOlder, setSheetLoadingOlder] = useState(false)
  const [sheetError, setSheetError] = useState('')
  const sheetReqRef = useRef(0)

  const updateFilter = (patch: Partial<ModeratorReportsFilter>) => {
    setMessage('')
    setStaleMessage('')
    setSearchParams(
      moderatorReportsSearch({
        ...filter,
        ...patch,
        page: patch.page ?? 0,
      }),
      { replace: true },
    )
  }

  const load = useCallback(async () => {
    const reqId = ++latestRequest.current
    setLoading(true)
    setError('')
    try {
      if (filter.tab === 'hidden') {
        const [postsResult, lockedResult] = await Promise.all([
          moderatorReportService.listHiddenPosts({ page: filter.page, size: PAGE_SIZE }),
          messagingService.moderatorListLocked(lockedPage, PAGE_SIZE).catch(() => null),
        ])
        if (reqId !== latestRequest.current) return
        const validLocked = (lockedResult?.content ?? []).filter(
          (c): c is LockedConversationItem & ModeratedConversation =>
            Boolean(c && typeof c === 'object' && 'learner' in c && c.learner && 'author' in c && c.author),
        )
        if (postsResult.content.length === 0 && validLocked.length === 0 && filter.page > 0) {
          const targetPage = postsResult.totalPages > 0 ? Math.min(filter.page - 1, postsResult.totalPages - 1) : 0
          setSearchParams(moderatorReportsSearch({ ...filter, page: targetPage }), { replace: true })
          return
        }
        setHiddenData(postsResult)
        setLockedConversations(
          validLocked.map(c => ({
            id: c.id,
            learner: c.learner,
            author: c.author,
            blocked: Boolean(c.blocked),
            locked: c.locked ?? true,
            lockNote: c.lockNote,
            lockedBy: c.lockedBy,
            lockedAt: c.lockedAt,
          })),
        )
        setLockedTotalPages(validLocked.length > 0 ? (lockedResult?.totalPages ?? 1) : 0)
        setReportsData(null)
        setLoadedKey(filterKey)
      } else {
        const status: ReportStatus = filter.tab === 'open' ? 'OPEN' : filter.status
        const result = await moderatorReportService.listReports({
          status,
          targetType,
          reason: filter.reason,
          page: filter.page,
          size: PAGE_SIZE,
        })
        if (reqId !== latestRequest.current) return
        if (result.content.length === 0 && filter.page > 0) {
          const targetPage = result.totalPages > 0 ? Math.min(filter.page - 1, result.totalPages - 1) : 0
          setSearchParams(moderatorReportsSearch({ ...filter, page: targetPage }), { replace: true })
          return
        }
        setReportsData(result)
        setHiddenData(null)
        setLockedConversations([])
        setLoadedKey(filterKey)
      }
    } catch (e) {
      if (reqId === latestRequest.current) {
        // A failed reload must not leave rows (and their actions) from before the last change on screen.
        setLoadedKey('')
        setError(forumErrorText(e, language, 'general', t('loadError')))
      }
    } finally {
      if (reqId === latestRequest.current) {
        setLoading(false)
      }
    }
  }, [filter.tab, targetType, filter.status, filter.reason, filter.page, lockedPage, filterKey, language, setSearchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load()
  }, [load, reloadTick])

  const loadSheetMessages = useCallback(
    async (convId: string) => {
      const reqId = ++sheetReqRef.current
      setSheetLoading(true)
      setSheetError('')
      try {
        const res = await messagingService.moderatorMessages(convId, { size: 30 })
        if (reqId !== sheetReqRef.current) return
        setSheetMessages(mergeMessagesBySeq([], res.messages))
        setSheetHasMore(res.hasMore)
      } catch (e) {
        if (reqId === sheetReqRef.current) {
          setSheetError(messagingErrorText(e, language, t('loadError')))
        }
      } finally {
        if (reqId === sheetReqRef.current) {
          setSheetLoading(false)
        }
      }
    },
    [language, t],
  )

  const openConversationViewer = (target: ViewerModalTarget) => {
    setViewerTarget(target)
    setSheetMessages([])
    setSheetHasMore(false)
    setSheetError('')
    void loadSheetMessages(target.conversation.id)
  }

  const handleLoadOlderSheetMessages = async () => {
    if (!viewerTarget || sheetLoadingOlder || !sheetHasMore || sheetMessages.length === 0) return
    const convId = viewerTarget.conversation.id
    const oldestSeq = sheetMessages[0].seq
    const reqId = sheetReqRef.current
    setSheetLoadingOlder(true)
    try {
      const res = await messagingService.moderatorMessages(convId, { beforeSeq: oldestSeq, size: 30 })
      if (reqId !== sheetReqRef.current) return
      setSheetMessages(prev => mergeMessagesBySeq(res.messages, prev))
      setSheetHasMore(res.hasMore)
    } catch (e) {
      if (reqId === sheetReqRef.current) {
        setSheetError(messagingErrorText(e, language, t('loadError')))
      }
    } finally {
      if (reqId === sheetReqRef.current) {
        setSheetLoadingOlder(false)
      }
    }
  }

  const openResolve = (item: ModeratorReportItem, action: ReportResolveAction) => {
    setDialog({ kind: 'resolve', item, action })
    setNote('')
    setNoteError(false)
    setDialogError('')
  }

  const openRestore = (post: ModeratedForumPost) => {
    setDialog({ kind: 'restore', post })
    setNote('')
    setNoteError(false)
    setDialogError('')
  }

  const openUnlock = (conversation: ModeratedConversation) => {
    setDialog({ kind: 'unlock', conversation })
    setNote('')
    setNoteError(false)
    setDialogError('')
  }

  const confirmDialog = async () => {
    if (!dialog || busy) return
    const needsNote =
      dialog.kind === 'resolve' &&
      (dialog.action === 'HIDE_CONTENT' || dialog.action === 'LOCK_CONVERSATION')
    if (validateModerationNote(needsNote, note)) {
      setNoteError(true)
      return
    }
    setBusy(true)
    setDialogError('')
    setMessage('')
    try {
      if (dialog.kind === 'resolve') {
        await moderatorReportService.resolveReport(dialog.item.id, {
          action: dialog.action,
          note,
        })
        setMessage(
          t(
            dialog.action === 'HIDE_CONTENT'
              ? 'resolvedHiddenMsg'
              : dialog.action === 'LOCK_CONVERSATION'
                ? 'resolvedLockedMsg'
                : 'resolvedDismissedMsg',
          ),
        )
      } else if (dialog.kind === 'restore') {
        await moderatorReportService.setPostVisibility(dialog.post.id, {
          action: 'RESTORE',
          note,
        })
        setMessage(t('restoredMsg'))
      } else {
        await messagingService.moderatorSetLocked(dialog.conversation.id, false, note)
        setMessage(t('unlockedMsg'))
      }
      setDialog(null)
      setViewerTarget(null)
      setStaleMessage('')
      await load()
    } catch (e) {
      if (isReportAlreadyHandled(e)) {
        setDialog(null)
        setViewerTarget(null)
        setStaleMessage(t('alreadyHandled'))
      } else if (
        e instanceof ApiError &&
        (e.code === 'FORUM_STATE_INVALID' || e.code === 'CONVERSATION_STATE_INVALID')
      ) {
        setDialog(null)
        setViewerTarget(null)
        setStaleMessage(forumErrorText(e, language, 'general', t('loadError')))
        await load()
      } else {
        setDialogError(forumErrorText(e, language, 'general', t('loadError')))
      }
    } finally {
      setBusy(false)
    }
  }

  const tabs: { key: ModeratorReportsTab; label: string }[] = [
    { key: 'open', label: t('tabOpen') },
    { key: 'handled', label: t('tabHandled') },
    { key: 'hidden', label: t('tabHidden') },
  ]

  const reports = reportsData?.content ?? []
  const hiddenPosts = hiddenData?.content ?? []
  const fresh = loadedKey === filterKey
  const totalPages = fresh ? ((filter.tab === 'hidden' ? hiddenData?.totalPages : reportsData?.totalPages) ?? 0) : 0
  const currentPage = (filter.tab === 'hidden' ? hiddenData?.page : reportsData?.page) ?? 0

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <ModeratorHeader
        section={vi ? 'Báo cáo & An toàn' : 'Reports & Safety'}
        icon={ShieldAlert}
        title={t('heading')}
        description={t('subtitle')}
        activePath="/moderator/reports"
        language={language}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div role="tablist" aria-label={t('heading')} className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/80 p-1">
              {tabs.map(tab => {
                const active = filter.tab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={cn(
                      'inline-flex h-8 cursor-pointer items-center rounded-lg px-3.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      touch,
                      active ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => updateFilter({ tab: tab.key })}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              className={cn('h-9 rounded-full px-4 font-semibold', touch)}
              onClick={() => setReloadTick(x => x + 1)}
            >
              <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
              {vi ? 'Làm mới' : 'Refresh'}
            </Button>
          </div>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {filter.tab !== 'hidden' && (
          <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
            <div className="flex items-center gap-2 border-b border-border/80 pb-3">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {vi ? 'Bộ lọc báo cáo' : 'Report filters'}
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-5">
              <div className="flex flex-col gap-1.5">
                <span className={fieldLabel}>{t('targetTypeFilter')}</span>
                <div role="group" aria-label={t('targetTypeFilter')} className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
                  {([
                    ['FORUM_POST', t('targetForumPost')],
                    ['CONVERSATION', t('targetConversation')],
                  ] as const).map(([value, label]) => {
                    const active = targetType === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        className={cn(
                          'inline-flex h-7 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          touch,
                          active ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                        )}
                        onClick={() => updateFilter({ targetType: value })}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {filter.tab === 'handled' && (
                <div className="flex flex-col gap-1.5">
                  <span className={fieldLabel}>{t('statusFilter')}</span>
                  <div role="group" aria-label={t('statusFilter')} className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
                    {([
                      ['ACTIONED', t(targetType === 'CONVERSATION' ? 'statusConversationLocked' : 'statusActioned')],
                      ['DISMISSED', t('statusDismissed')],
                    ] as const).map(([value, label]) => {
                      const active = filter.status === value
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          className={cn(
                            'inline-flex h-7 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            touch,
                            active ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                          )}
                          onClick={() => updateFilter({ status: value })}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mod-report-reason" className={fieldLabel}>{t('reasonFilter')}</Label>
                <NativeSelect
                  id="mod-report-reason"
                  value={filter.reason}
                  className={cn('h-9 w-56 rounded-lg bg-background/70', touch)}
                  onChange={e => updateFilter({ reason: e.target.value as ReportReason | '' })}
                >
                  <NativeSelectOption value="">{t('allReasons')}</NativeSelectOption>
                  {REPORT_REASONS.map(r => (
                    <NativeSelectOption key={r} value={r}>{reportReasonLabel[r][language]}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>
          </Card>
        )}

        {staleMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-amber-border bg-tone-amber-bg px-5 py-3.5 text-sm font-medium text-tone-amber-fg"
          >
            <span>{staleMessage}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={cn('rounded-full', touch)}
              onClick={() => {
                setStaleMessage('')
                setReloadTick(x => x + 1)
              }}
            >
              <RefreshCw aria-hidden />
              {t('reload')}
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-3.5 text-sm text-danger"
          >
            <span>{error}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={cn('rounded-full', touch)}
              onClick={() => setReloadTick(x => x + 1)}
            >
              <RefreshCw aria-hidden />
              {t('retry')}
            </Button>
          </div>
        )}

        {message && (
          <p
            role="status"
            className="inline-flex items-center gap-2 rounded-2xl border border-tone-green-border bg-tone-green-bg px-5 py-3.5 text-sm font-medium text-tone-green-fg"
          >
            <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            {message}
          </p>
        )}

        {!fresh ? (
          error && !loading ? null : (
            <div role="status" aria-label={t('loading')} className="flex flex-col gap-4">
              {[0, 1, 2].map(i => (
                <Skeleton key={i} className="h-44 rounded-2xl" />
              ))}
            </div>
          )
        ) : filter.tab === 'hidden' ? (
          hiddenPosts.length === 0 && lockedConversations.length === 0 ? (
            <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
              <EmptyState icon={Inbox} title={t('emptyHidden')} />
            </Card>
          ) : (
            <div className="flex flex-col gap-6">
              {hiddenPosts.length > 0 && (
                <section aria-label={t('sectionHiddenPosts')} className="flex flex-col gap-3.5">
                  {lockedConversations.length > 0 && (
                    <div className="flex items-center gap-2.5">
                      <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
                      <h2 className="text-base font-bold tracking-tight text-foreground">{t('sectionHiddenPosts')}</h2>
                    </div>
                  )}
                  <ul className="m-0 flex list-none flex-col gap-4 p-0">
                    {hiddenPosts.map(post => (
                      <li key={post.id}>
                        <Card className="gap-4 rounded-2xl border border-border border-l-4 border-l-tone-rose-fg bg-card p-5 shadow-2xs dark:shadow-none">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone="slate">
                                {post.type === 'QUESTION' ? t('questionLabel') : t('answerLabel')}
                              </Badge>
                              {post.questionTitle && (
                                <span className="font-bold text-foreground [overflow-wrap:anywhere]">{post.questionTitle}</span>
                              )}
                              {post.publiclyVisible ? (
                                <Link
                                  to={`/forum/${post.questionId}`}
                                  className={cn('inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline', touch)}
                                >
                                  <ExternalLink aria-hidden className="size-3.5" />
                                  {t('openInForum')}
                                </Link>
                              ) : (
                                <Badge tone="slate">{t('noLongerPublic')}</Badge>
                              )}
                            </div>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className={cn('rounded-xl', touch)}
                              onClick={() => openRestore(post)}
                            >
                              <RotateCcw aria-hidden />
                              {t('restore')}
                            </Button>
                          </div>

                          <div className="rounded-xl border border-border/80 bg-background/70 p-4 dark:bg-background/50">
                            <CollapsibleMarkdown content={post.content} language={language} />
                          </div>

                          {post.moderationNote && (
                            <p className="rounded-xl border border-tone-amber-border bg-tone-amber-bg px-3.5 py-2.5 text-xs font-medium text-tone-amber-fg">
                              “{post.moderationNote}”
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              <span>{t('authorLabel')}:</span>
                              <UserAvatar name={post.author.fullName} url={post.author.avatarUrl} className="size-5 text-[10px]" />
                              <strong className="font-semibold text-foreground">{post.author.fullName}</strong>
                            </span>
                            {post.hiddenBy && (
                              <span className="inline-flex items-center gap-1.5">
                                <span>{t('hiddenByLabel')}:</span>
                                <strong className="font-semibold text-foreground">{post.hiddenBy.fullName}</strong>
                              </span>
                            )}
                            {post.hiddenAt && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarDays aria-hidden className="size-3.5" />
                                {formatDate(post.hiddenAt, language)}
                              </span>
                            )}
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {lockedConversations.length > 0 && (
                <section aria-label={t('sectionLockedConversations')} className="flex flex-col gap-3.5">
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
                    <h2 className="text-base font-bold tracking-tight text-foreground">{t('sectionLockedConversations')}</h2>
                  </div>
                  <ul className="m-0 flex list-none flex-col gap-4 p-0">
                    {lockedConversations.map(conv => (
                      <li key={conv.id}>
                        <Card className="gap-4 rounded-2xl border border-border border-l-4 border-l-tone-rose-fg bg-card p-5 shadow-2xs dark:shadow-none">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">{t('targetConversation')}</Badge>
                              <Badge tone="rose">
                                <Lock className="size-3" aria-hidden />
                                {t('statusLocked')}
                              </Badge>
                              {conv.blocked && (
                                <Badge tone="amber">
                                  <Ban className="size-3" aria-hidden />
                                  {t('statusBlocked')}
                                </Badge>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={cn('rounded-xl', touch)}
                                onClick={() => openConversationViewer({ conversation: conv, fromLockedList: true })}
                              >
                                <MessageCircle aria-hidden />
                                {t('viewMessages')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={cn('rounded-xl', touch)}
                                onClick={() => openUnlock(conv)}
                              >
                                <Unlock aria-hidden />
                                {t('unlockConversation')}
                              </Button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-background/70 p-3.5 text-sm dark:bg-background/50">
                            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                              {t('participants')}:
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <UserAvatar name={conv.learner.fullName} url={conv.learner.avatarUrl} className="size-6 text-[10px]" />
                              <strong className="font-semibold text-foreground">{conv.learner.fullName}</strong>
                              <Badge tone="slate" className="text-[11px]">{t('learnerRole')}</Badge>
                            </span>
                            <ArrowLeftRight className="size-4 text-muted-foreground" aria-hidden />
                            <span className="inline-flex items-center gap-1.5">
                              <UserAvatar name={conv.author.fullName} url={conv.author.avatarUrl} className="size-6 text-[10px]" />
                              <strong className="font-semibold text-foreground">{conv.author.fullName}</strong>
                              <Badge tone="slate" className="text-[11px]">{t('authorRole')}</Badge>
                            </span>
                          </div>

                          {conv.lockNote && (
                            <p className="rounded-xl border border-tone-amber-border bg-tone-amber-bg px-3.5 py-2.5 text-xs font-medium text-tone-amber-fg">
                              “<span>{conv.lockNote}</span>”
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {conv.lockedBy && (
                              <span className="inline-flex items-center gap-1.5">
                                <span>{t('lockedByLabel')}:</span>
                                <strong className="font-semibold text-foreground">{conv.lockedBy.fullName}</strong>
                              </span>
                            )}
                            {conv.lockedAt && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarDays aria-hidden className="size-3.5" />
                                {formatDate(conv.lockedAt, language)}
                              </span>
                            )}
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                  {lockedTotalPages > 1 && (
                    <Pagination
                      language={language}
                      page={lockedPage}
                      totalPages={lockedTotalPages}
                      loading={loading}
                      onPageChange={setLockedPage}
                    />
                  )}
                </section>
              )}
            </div>
          )
        ) : reports.length === 0 ? (
          <Card className="rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none">
            <EmptyState
              icon={ShieldAlert}
              title={t(filter.tab === 'open' ? 'emptyOpen' : 'emptyHandled')}
            />
          </Card>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {reports.map(item => {
              const conv = item.conversation
              const isConv = item.targetType === 'CONVERSATION' || Boolean(conv)
              const borderAccent = item.status === 'OPEN'
                ? 'border-l-4 border-l-primary'
                : item.status === 'ACTIONED'
                  ? 'border-l-4 border-l-tone-rose-fg'
                  : 'border-l-4 border-l-border'

              if (isConv && conv) {
                return (
                  <li key={item.id}>
                    <Card className={cn('gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs dark:shadow-none', borderAccent)}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={REASON_TONE[item.reason]}>{reportReasonLabel[item.reason][language]}</Badge>
                          <Badge tone={STATUS_TONE[item.status]}>
                            {item.status === 'ACTIONED' ? t('statusConversationLocked') : reportStatusLabel[item.status][language]}
                          </Badge>
                          <Badge variant="outline">{t('targetConversation')}</Badge>
                          {conv.blocked && (
                            <Badge tone="amber">
                              <Ban className="size-3" aria-hidden />
                              {t('statusBlocked')}
                            </Badge>
                          )}
                          {conv.locked && (
                            <Badge tone="rose">
                              <Lock className="size-3" aria-hidden />
                              {t('statusLocked')}
                            </Badge>
                          )}
                          {item.otherOpenReports > 0 && (
                            <Badge tone="amber">{t('moreReports', { n: item.otherOpenReports })}</Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn('rounded-xl', touch)}
                            onClick={() => openConversationViewer({ conversation: conv, reportItem: item })}
                          >
                            <MessageCircle aria-hidden />
                            {t('viewMessages')}
                          </Button>
                          {item.status === 'OPEN' && (
                            <>
                              {!conv.locked && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className={cn('rounded-xl', touch)}
                                  onClick={() => openResolve(item, 'LOCK_CONVERSATION')}
                                >
                                  <Lock aria-hidden />
                                  {t('lockConversation')}
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className={cn('rounded-xl', touch)}
                                onClick={() => openResolve(item, 'DISMISS')}
                              >
                                <Check aria-hidden />
                                {t('dismiss')}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {item.description && (
                        <p className="border-l-3 border-l-primary pl-3.5 text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
                          “<span>{item.description}</span>”
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{t('reporterLabel')}:</span>
                          <UserAvatar name={item.reporter.fullName} url={item.reporter.avatarUrl} className="size-5 text-[10px]" />
                          <strong className="font-semibold text-foreground">{item.reporter.fullName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays aria-hidden className="size-3.5" />
                          {formatDate(item.createdAt, language)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-background/70 p-4 text-sm dark:bg-background/50">
                        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          {t('participants')}:
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <UserAvatar name={conv.learner.fullName} url={conv.learner.avatarUrl} className="size-6 text-[10px]" />
                          <strong className="font-semibold text-foreground">{conv.learner.fullName}</strong>
                          <Badge tone="slate" className="text-[11px]">{t('learnerRole')}</Badge>
                        </span>
                        <ArrowLeftRight className="size-4 text-muted-foreground" aria-hidden />
                        <span className="inline-flex items-center gap-1.5">
                          <UserAvatar name={conv.author.fullName} url={conv.author.avatarUrl} className="size-6 text-[10px]" />
                          <strong className="font-semibold text-foreground">{conv.author.fullName}</strong>
                          <Badge tone="slate" className="text-[11px]">{t('authorRole')}</Badge>
                        </span>
                      </div>

                      {item.resolutionNote && (
                        <p className="rounded-xl border border-border/80 bg-muted/35 px-3.5 py-2 text-xs text-muted-foreground">
                          “{item.resolutionNote}”
                        </p>
                      )}
                    </Card>
                  </li>
                )
              }

              return (
                <li key={item.id}>
                  <Card className={cn('gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs dark:shadow-none', borderAccent)}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={REASON_TONE[item.reason]}>{reportReasonLabel[item.reason][language]}</Badge>
                        <Badge tone={STATUS_TONE[item.status]}>{reportStatusLabel[item.status][language]}</Badge>
                        <Badge variant="outline">
                          {item.post.type === 'QUESTION' ? t('questionLabel') : t('answerLabel')}
                        </Badge>
                        {item.otherOpenReports > 0 && (
                          <Badge tone="amber">{t('moreReports', { n: item.otherOpenReports })}</Badge>
                        )}
                      </div>

                      {item.status === 'OPEN' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className={cn('rounded-xl', touch)}
                            onClick={() => openResolve(item, 'HIDE_CONTENT')}
                          >
                            <EyeOff aria-hidden />
                            {t('hideContent')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn('rounded-xl', touch)}
                            onClick={() => openResolve(item, 'DISMISS')}
                          >
                            <Check aria-hidden />
                            {t('dismiss')}
                          </Button>
                        </div>
                      )}
                    </div>

                    {item.description && (
                      <p className="border-l-3 border-l-primary pl-3.5 text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
                        “{item.description}”
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{t('reporterLabel')}:</span>
                        <UserAvatar name={item.reporter.fullName} url={item.reporter.avatarUrl} className="size-5 text-[10px]" />
                        <strong className="font-semibold text-foreground">{item.reporter.fullName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {formatDate(item.createdAt, language)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-background/70 p-4 dark:bg-background/50">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {item.post.questionTitle && (
                            <span className="font-bold text-foreground [overflow-wrap:anywhere]">
                              {item.post.questionTitle}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <span>{t('authorLabel')}:</span>
                            <UserAvatar name={item.post.author.fullName} url={item.post.author.avatarUrl} className="size-5 text-[10px]" />
                            <strong className="font-semibold text-foreground">{item.post.author.fullName}</strong>
                          </span>
                        </div>

                        {item.post.publiclyVisible ? (
                          <Link
                            to={`/forum/${item.post.questionId}`}
                            className={cn('inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline', touch)}
                          >
                            <ExternalLink aria-hidden className="size-3.5" />
                            {t('openInForum')}
                          </Link>
                        ) : (
                          <Badge tone="slate">{t('noLongerPublic')}</Badge>
                        )}
                      </div>

                      <CollapsibleMarkdown content={item.post.content} language={language} />
                    </div>

                    {item.resolutionNote && (
                      <p className="rounded-xl border border-border/80 bg-muted/35 px-3.5 py-2 text-xs text-muted-foreground">
                        “{item.resolutionNote}”
                      </p>
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        )}

        {totalPages > 1 && (
          <Pagination
            language={language}
            page={currentPage}
            totalPages={totalPages}
            loading={loading}
            onPageChange={page => updateFilter({ page })}
          />
        )}
      </div>

      {/* Centered Frosted-Backdrop Read-only Conversation Message Viewer Modal */}
      <Dialog open={viewerTarget !== null} onOpenChange={open => { if (!open) setViewerTarget(null) }}>
        {viewerTarget && (
          <DialogContent
            closeLabel={t('close')}
            className="flex h-[84vh] max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-2xl"
          >
            <DialogHeader className="tv-hero-wash gap-2.5 border-b border-border px-6 py-5 pr-14 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                  {viewerTarget.conversation.learner.fullName} ↔ {viewerTarget.conversation.author.fullName}
                </DialogTitle>
                {viewerTarget.conversation.blocked && (
                  <Badge tone="amber">{t('statusBlocked')}</Badge>
                )}
                {viewerTarget.conversation.locked && (
                  <Badge tone="rose">{t('statusLocked')}</Badge>
                )}
              </div>
              <DialogDescription className="flex items-start gap-2 rounded-xl border border-primary-soft-border bg-primary-soft/45 px-3.5 py-2.5 text-xs font-medium text-foreground">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
                <span>{t('moderatorPrivacyNote')}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="flex min-h-0 flex-1 flex-col bg-background/70">
              {sheetLoading ? (
                <div role="status" aria-label={t('loading')} className="flex flex-1 flex-col gap-3 p-6">
                  <Skeleton className="h-16 w-2/3 rounded-2xl" />
                  <Skeleton className="h-16 w-2/3 self-end rounded-2xl" />
                  <Skeleton className="h-16 w-1/2 rounded-2xl" />
                </div>
              ) : sheetError ? (
                <div role="alert" className="m-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
                  <span>{sheetError}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={cn('rounded-full', touch)}
                    onClick={() => void loadSheetMessages(viewerTarget.conversation.id)}
                  >
                    <RefreshCw aria-hidden />
                    {t('retry')}
                  </Button>
                </div>
              ) : (
                <ConversationMessageThread
                  language={language}
                  messages={sheetMessages}
                  hasMoreOlder={sheetHasMore}
                  loadingOlder={sheetLoadingOlder}
                  onLoadOlder={() => void handleLoadOlderSheetMessages()}
                  viewer={{
                    otherUserId: viewerTarget.conversation.learner.id,
                    participantsById: {
                      [viewerTarget.conversation.learner.id]: `${viewerTarget.conversation.learner.fullName} (${t('learnerRole')})`,
                      [viewerTarget.conversation.author.id]: `${viewerTarget.conversation.author.fullName} (${t('authorRole')})`,
                    },
                  }}
                />
              )}
            </div>

            {(viewerTarget.reportItem?.status === 'OPEN' || viewerTarget.fromLockedList) && (
              <DialogFooter className="flex-row flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/25 px-6 py-4">
                {viewerTarget.reportItem?.status === 'OPEN' && (
                  <>
                    {!viewerTarget.conversation.locked && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className={cn('rounded-xl', touch)}
                        onClick={() => openResolve(viewerTarget.reportItem!, 'LOCK_CONVERSATION')}
                      >
                        <Lock aria-hidden />
                        {t('lockConversation')}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className={cn('rounded-xl', touch)}
                      onClick={() => openResolve(viewerTarget.reportItem!, 'DISMISS')}
                    >
                      <Check aria-hidden />
                      {t('dismiss')}
                    </Button>
                  </>
                )}
                {viewerTarget.fromLockedList && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={cn('rounded-xl', touch)}
                    onClick={() => openUnlock(viewerTarget.conversation)}
                  >
                    <Unlock aria-hidden />
                    {t('unlockConversation')}
                  </Button>
                )}
              </DialogFooter>
            )}
          </DialogContent>
        )}
      </Dialog>

      {/* Resolve / Restore / Unlock Dialog */}
      <Dialog open={dialog !== null} onOpenChange={open => { if (!open && !busy) setDialog(null) }}>
        {dialog && (
          <DialogContent className="gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-md">
            <DialogHeader className="tv-hero-wash border-b border-border px-6 py-5 text-left">
              <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">
                {dialog.kind === 'restore'
                  ? t('restoreDialogTitle')
                  : dialog.kind === 'unlock'
                    ? t('unlockDialogTitle')
                    : dialog.action === 'HIDE_CONTENT'
                      ? t('hideDialogTitle')
                      : dialog.action === 'LOCK_CONVERSATION'
                        ? t('lockDialogTitle')
                        : t('dismissDialogTitle')}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {dialog.kind === 'restore'
                  ? t('restoreDialogDesc')
                  : dialog.kind === 'unlock'
                    ? t('unlockDialogDesc')
                    : dialog.action === 'HIDE_CONTENT'
                      ? t('hideDialogDesc')
                      : dialog.action === 'LOCK_CONVERSATION'
                        ? t('lockDialogDesc')
                        : dialog.item.targetType === 'CONVERSATION'
                          ? t('dismissConversationDesc')
                          : t('dismissDialogDesc')}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-2 px-6 py-5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="mod-report-note" className={fieldLabel}>
                  {t(
                    dialog.kind === 'resolve' && dialog.action === 'HIDE_CONTENT'
                      ? 'noteLabelRequired'
                      : dialog.kind === 'resolve' && dialog.action === 'LOCK_CONVERSATION'
                        ? 'lockNoteLabelRequired'
                        : 'noteLabelOptional',
                  )}
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums">{note.trim().length}/1.000</span>
              </div>
              <Textarea
                id="mod-report-note"
                rows={4}
                className="rounded-lg bg-background/70"
                value={note}
                disabled={busy}
                aria-invalid={noteError}
                onChange={e => {
                  setNote(e.target.value)
                  if (noteError) setNoteError(false)
                }}
              />
              {noteError && <p role="alert" className="text-xs font-medium text-danger">{t('noteMissing')}</p>}
              {dialogError && (
                <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">
                  {dialogError}
                </p>
              )}
            </div>

            <DialogFooter className="border-t border-border bg-muted/25 px-6 py-4">
              <Button type="button" variant="outline" className={touch} disabled={busy} onClick={() => setDialog(null)}>
                {t('cancel')}
              </Button>
              <Button
                type="button"
                variant={
                  dialog.kind === 'resolve' &&
                    (dialog.action === 'HIDE_CONTENT' || dialog.action === 'LOCK_CONVERSATION')
                    ? 'destructive'
                    : 'default'
                }
                className={touch}
                disabled={busy}
                onClick={() => void confirmDialog()}
              >
                {dialog.kind === 'restore'
                  ? t('restore')
                  : dialog.kind === 'unlock'
                    ? t('unlockConversation')
                    : dialog.action === 'HIDE_CONTENT'
                      ? t('hideContent')
                      : dialog.action === 'LOCK_CONVERSATION'
                        ? t('lockConversation')
                        : t('dismiss')}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </main>
  )
}
