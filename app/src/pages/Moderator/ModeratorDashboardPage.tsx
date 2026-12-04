import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Dumbbell,
  EyeOff,
  FileText,
  GraduationCap,
  ListChecks,
  MessageSquareQuote,
  MessagesSquare,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { moderatorText } from '../../data/articleI18n'
import { dashboardText, formatCount } from '../../data/dashboardI18n'
import { dashboard } from '../../services/dashboardService'
import type { Language } from '../../types/preferences'
import { DashboardStatTile, useDashboardData, type StatTileItem } from '../Admin/AdminDashboardPage'
import { ChartCard, RankedBars } from '@/components/DashboardCharts'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

const shortcuts = [
  {
    path: '/moderator/articles',
    icon: FileText,
    tile: 'bg-primary-soft text-accent-text',
    title: { vi: 'Kiểm duyệt bài viết', en: 'Review articles' },
    text: { vi: 'So sánh bản đề xuất với bản công khai, duyệt xuất bản hoặc yêu cầu tác giả chỉnh sửa.', en: 'Compare proposals against live versions, approve or request revisions.' },
  },
  {
    path: '/moderator/courses',
    icon: BookOpen,
    tile: 'bg-tone-blue-bg text-tone-blue-fg',
    title: { vi: 'Kiểm duyệt khóa học', en: 'Review courses' },
    text: { vi: 'Rà soát thay đổi theo từng chương và bài học, kiểm tra video và nội dung giảng dạy.', en: 'Inspect chapter and lesson changes, verify videos and learning materials.' },
  },
  {
    path: '/moderator/exercises',
    icon: ListChecks,
    tile: 'bg-tone-purple-bg text-tone-purple-fg',
    title: { vi: 'Kiểm duyệt bài tập', en: 'Review exercises' },
    text: { vi: 'Kiểm tra bộ câu hỏi trắc nghiệm và flashcard, đối chiếu đáp án đúng và giải thích.', en: 'Verify quiz sets and flashcards, review answers and explanations.' },
  },
  {
    path: '/moderator/interview-questions',
    icon: MessageSquareQuote,
    tile: 'bg-tone-amber-bg text-tone-amber-fg',
    title: { vi: 'Câu hỏi phỏng vấn', en: 'Interview questions' },
    text: { vi: 'Đánh giá câu hỏi tự luận, gợi ý và đáp án mẫu trước khi mở cho người học luyện tập.', en: 'Review open-ended questions, hints and sample answers before publishing.' },
  },
  {
    path: '/moderator/reports',
    icon: ShieldAlert,
    tile: 'bg-tone-rose-bg text-tone-rose-fg',
    title: { vi: 'Báo cáo vi phạm', en: 'Violation reports' },
    text: { vi: 'Xử lý báo cáo bài viết diễn đàn, xem cuộc trò chuyện bị báo cáo và khôi phục nội dung ẩn.', en: 'Resolve forum and conversation reports, lock chats or restore hidden posts.' },
  },
  {
    path: '/forum',
    icon: MessagesSquare,
    tile: 'bg-tone-green-bg text-tone-green-fg',
    title: { vi: 'Diễn đàn hỏi đáp', en: 'Community Q&A' },
    text: { vi: 'Theo dõi thảo luận cộng đồng trực tiếp và nắm bắt sớm các chủ đề cần kiểm duyệt.', en: 'Browse live community discussions and spot threads needing moderation.' },
  },
]

export function ModeratorDashboardPage({ language }: { language: Language }) {
  const t = moderatorText(language)
  const dt = dashboardText(language)
  const vi = language === 'vi'
  const { data, loading, error, reload } = useDashboardData(dashboard.moderator)

  const initialLoading = loading && data === null && !error
  const showPlaceholder = initialLoading || error

  const tiles: StatTileItem[] = [
    {
      key: 'articles',
      label: dt('articlesPending'),
      value: data?.pending?.articles,
      icon: FileText,
      iconClass: 'bg-primary-soft text-accent-text',
      to: '/moderator/articles',
      attention: true,
    },
    {
      key: 'courses',
      label: dt('coursesPending'),
      value: data?.pending?.courses,
      icon: GraduationCap,
      iconClass: 'bg-tone-blue-bg text-tone-blue-fg',
      to: '/moderator/courses',
      attention: true,
    },
    {
      key: 'exercises',
      label: dt('exerciseSetsPending'),
      value: data?.pending?.exerciseSets,
      icon: Dumbbell,
      iconClass: 'bg-tone-purple-bg text-tone-purple-fg',
      to: '/moderator/exercises',
      attention: true,
    },
    {
      key: 'interviews',
      label: dt('interviewQuestionsPending'),
      value: data?.pending?.interviewQuestions,
      icon: MessageSquareQuote,
      iconClass: 'bg-tone-amber-bg text-tone-amber-fg',
      to: '/moderator/interview-questions',
      attention: true,
    },
    {
      key: 'reports',
      label: dt('openReports'),
      value: data?.reports?.open,
      icon: ShieldAlert,
      iconClass: 'bg-tone-rose-bg text-tone-rose-fg',
      to: '/moderator/reports',
      attention: true,
    },
    {
      key: 'hidden',
      label: dt('hiddenContent'),
      value: data?.reports?.hiddenPosts,
      icon: EyeOff,
      iconClass: 'bg-secondary text-muted-foreground',
      to: '/moderator/reports?tab=hidden',
    },
  ]

  const visibleTiles = showPlaceholder ? tiles : tiles.filter(item => typeof item.value === 'number')
  // Pending work only: hidden content is not a queue waiting for a decision.
  const queueRows = [
    { key: 'articles', label: dt('articles'), value: data?.pending?.articles },
    { key: 'courses', label: dt('courses'), value: data?.pending?.courses },
    { key: 'exercises', label: dt('exerciseSets'), value: data?.pending?.exerciseSets },
    { key: 'interviews', label: dt('interviewQuestions'), value: data?.pending?.interviewQuestions },
    { key: 'reports', label: dt('reportsShort'), value: data?.reports?.open },
  ]
  const showQueueChart = !error && (initialLoading || (!showPlaceholder && queueRows.some(row => typeof row.value === 'number')))
  const pendingArticles = typeof data?.pending?.articles === 'number' ? data.pending.articles : null
  const totalPending = !showPlaceholder
    ? queueRows.map(r => r.value).filter((v): v is number => typeof v === 'number').reduce((sum, v) => sum + v, 0)
    : null

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      {/* Full-bleed Moderator Command Header */}
      <header className="tv-hero-wash w-full border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-4 px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-text">
              <ShieldCheck className="size-3.5" aria-hidden />
              {vi ? 'Trung tâm kiểm duyệt TechVerse' : 'TechVerse moderation console'}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {t('dashboardTitle')}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t('dashboardSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {totalPending !== null && (
              <Badge
                tone={totalPending > 0 ? 'amber' : 'green'}
                className="h-9 rounded-full px-3.5 text-xs font-semibold tabular-nums"
              >
                {totalPending > 0
                  ? (vi ? `${formatCount(totalPending, language)} mục chờ xử lý` : `${formatCount(totalPending, language)} items pending`)
                  : (vi ? 'Tất cả hàng đợi đã sạch' : 'All queues clear')}
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={reload}
              className={cn('h-9 rounded-full px-4 font-semibold', touch)}
            >
              <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin')} />
              {dt('refresh')}
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tone-rose-border bg-tone-rose-bg px-5 py-3.5 text-sm text-danger"
          >
            <span>{dt('loadError')}</span>
            <Button type="button" variant="outline" size="sm" onClick={reload} className={cn('rounded-full', touch)}>
              <RefreshCw aria-hidden className="size-4" />
              {dt('retry')}
            </Button>
          </div>
        )}

        {/* Section 1: Pending Queue KPI Strip */}
        {visibleTiles.length > 0 && (
          <section aria-label={dt('overview')} className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                {dt('overview')}
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
              {visibleTiles.map(tile => (
                <DashboardStatTile
                  key={tile.key}
                  label={tile.label}
                  value={tile.value}
                  icon={tile.icon}
                  iconClass={tile.iconClass}
                  to={tile.to}
                  attention={tile.attention}
                  initialLoading={initialLoading}
                  language={language}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Queue Load Chart + Priority Action Banner */}
        <div className="grid items-stretch gap-5 lg:grid-cols-12">
          {showQueueChart && (
            <ChartCard
              title={dt('pendingByQueue')}
              hint={dt('pendingByQueueHint')}
              loading={initialLoading}
              className="lg:col-span-7"
            >
              <RankedBars title={dt('pendingByQueue')} rows={queueRows} language={language} noData={dt('noData')} />
            </ChartCard>
          )}

          <Card
            className={cn(
              'flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 shadow-2xs dark:shadow-none',
              showQueueChart ? 'lg:col-span-5' : 'lg:col-span-12',
            )}
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-accent-text">
                  <ClipboardList className="size-5" />
                </span>
                {pendingArticles !== null && (
                  <Badge tone={pendingArticles > 0 ? 'amber' : 'green'} className="rounded-full px-3 py-1 text-xs font-semibold tabular-nums">
                    {pendingArticles > 0
                      ? (vi ? 'Cần xem ngay' : 'Needs review')
                      : (vi ? 'Đã xử lý xong' : 'Up to date')}
                  </Badge>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <h2 className="text-base font-bold tracking-tight text-foreground">{t('queueTitle')}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {pendingArticles === null ? t('queueFallback') : t('queueText', { n: pendingArticles })}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-border/80 pt-4">
              <Button asChild size="sm" className={cn('rounded-full px-4 font-semibold', touch)}>
                <Link to="/moderator/articles">
                  {t('openQueue')}
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className={cn('rounded-full px-4 font-semibold', touch)}>
                <Link to="/moderator/reports">
                  {vi ? 'Xem báo cáo vi phạm' : 'Open reports'}
                </Link>
              </Button>
            </div>
          </Card>
        </div>

        {/* Section 3: Quick Moderation Areas Grid */}
        <section aria-labelledby="moderator-shortcuts" className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
            <h2 id="moderator-shortcuts" className="text-lg font-bold tracking-tight text-foreground">
              {vi ? 'Khu vực kiểm duyệt' : 'Moderation areas'}
            </h2>
          </div>
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {shortcuts.map(({ path, icon: Icon, tile, title, text }) => (
              <li key={path} className="flex">
                <Link
                  to={path}
                  className="group flex w-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xs outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring dark:shadow-none"
                >
                  <span className={cn('flex size-11 items-center justify-center rounded-xl', tile)}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-sm font-bold text-foreground transition-colors group-hover:text-accent-text">
                      {title[language]}
                    </span>
                    <span className="text-xs leading-relaxed text-muted-foreground">
                      {text[language]}
                    </span>
                  </span>
                  <span aria-hidden className="mt-auto inline-flex items-center gap-1 pt-1 text-xs font-semibold text-accent-text">
                    {vi ? 'Mở hàng đợi' : 'Open queue'}
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
