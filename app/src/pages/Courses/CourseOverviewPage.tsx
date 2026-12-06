import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cloudImage } from '@/lib/utils'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BookOpen, CalendarDays, ChevronDown, Hash, Layers, ListChecks, Lock, MessageCircle, PlayCircle, RefreshCw, Check } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { MarkdownContent } from '../../components/MarkdownContent'
import { UserAvatar } from '../../components/UserAvatar'
import { TopicIcon } from '../Admin/topicIcons'
import { courseErrorText, readerCourseText } from '../../data/courseI18n'
import { messagingErrorText, messagingText } from '../../data/messagingI18n'
import { ApiError } from '../../services/api/client'
import { flatLessons, lessonAccess, publicCourses } from '../../services/courseService'
import { messagingService } from '../../services/messagingService'
import { formatDate } from '../Author/AuthorBlogsPage'
import { CourseFrame, type FrameActions } from './CourseFrame'
import { LEVEL_TONE, PriceChip, ProgressBar, touch } from './courseParts'
import type { PublicCourseDetail } from '../../types/courses'
import type { Language } from '../../types/preferences'

/** Course overview (wireframe 2c-3): info card + CTA by `viewer`, description, accordion of chapters; shares the learning frame. */
export function CourseOverviewPage({ language = 'vi', authenticated = false, currentUserId }: { language?: Language; authenticated?: boolean; currentUserId?: string }) {
  const t = readerCourseText(language)
  const mt = messagingText(language)
  const navigate = useNavigate()
  const { id = '' } = useParams()
  const [course, setCourse] = useState<PublicCourseDetail | null>(null)
  const [error, setError] = useState<{ missing: boolean; text: string } | null>(null)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [messagingAuthor, setMessagingAuthor] = useState(false)
  const [messageError, setMessageError] = useState<string | null>(null)
  const latest = useRef(0)

  const handleMessageAuthor = async (courseId: string) => {
    if (!authenticated) {
      navigate('/login', { state: { returnTo: `/courses/${courseId}` } })
      return
    }
    if (messagingAuthor) return
    setMessagingAuthor(true)
    setMessageError(null)
    try {
      const conv = await messagingService.openConversation(courseId)
      navigate(`/messages/${conv.id}`)
    } catch (e) {
      setMessageError(messagingErrorText(e, language))
    } finally {
      setMessagingAuthor(false)
    }
  }

  const load = useCallback(async () => {
    const request = ++latest.current
    setCourse(null); setError(null)
    try {
      const result = await publicCourses.detail(id)
      if (request !== latest.current) return
      setCourse(result)
      setOpen(new Set(result.chapters.slice(0, 1).map(chapter => chapter.id)))
    } catch (e) {
      if (request === latest.current) setError({ missing: e instanceof ApiError && e.status === 404, text: courseErrorText(e, language, t('loadError')) })
    }
  }, [id, language]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load() }, [load])
  useEffect(() => { window.scrollTo(0, 0) }, [id])

  const shell = (content: ReactNode) => <main className="tw-page mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">{content}</main>
  const back = <Button asChild variant="outline" className={cn('self-start', touch)}><Link to="/courses">{t('backToCourses')}</Link></Button>
  if (error?.missing) return shell(<EmptyState icon={BookOpen} title={t('notFound')} action={back} />)
  if (error) return shell(<div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
    <span>{error.text}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => void load()}><RefreshCw aria-hidden />{t('retry')}</Button></div>)
  if (!course) return shell(<div role="status" aria-label={t('loading')} className="flex flex-col gap-4"><Skeleton className="h-48 rounded-2xl" /><Skeleton className="aspect-video rounded-2xl" />{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>)

  const lessons = flatLessons(course.chapters)
  const firstPreview = lessons.find(lesson => lesson.preview)
  const allOpen = course.chapters.every(chapter => open.has(chapter.id))
  const topicKey = course.topic.name.trim().toLowerCase()
  const uniqueTags = course.tags.filter(tag => tag.name.trim().toLowerCase() !== topicKey)
  const continueLesson = course.viewer.enrolled ? course.learning?.continueLesson : null
  const progress = course.viewer.enrolled ? course.learning?.progress : null
  const paid = course.priceAmount > 0

  return <CourseFrame language={language} authenticated={authenticated} courseId={course.id} title={course.title} chapters={course.chapters} viewer={course.viewer} learning={course.learning} priceAmount={course.priceAmount}>
    {(actions: FrameActions) => <main id="lesson-content" className="tw-page mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <nav aria-label={t('breadcrumb')} className="text-sm text-muted-foreground"><Link to="/courses" className={cn('hover:text-foreground', touch)}>{t('back')}</Link> › <span className="text-foreground">{course.title}</span></nav>

      <section aria-labelledby="course-title" className="tv-hero-wash overflow-hidden rounded-2xl border border-border p-5 shadow-2xs sm:p-7 dark:shadow-none">
        <div className={cn('grid items-start gap-6', course.coverImageUrl && 'lg:grid-cols-[minmax(0,1fr)_320px]')}>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={LEVEL_TONE[course.level]} className="font-medium">{t(course.level)}</Badge>
              <Badge className="border-primary-soft-border bg-primary-soft font-medium text-accent-text"><TopicIcon compact icon={course.topic.icon} name={course.topic.name} className="size-3.5" />{course.topic.name}</Badge>
            </div>
            <h1 id="course-title" className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{course.title}</h1>
            {course.summary && <p className="line-clamp-3 text-base leading-relaxed text-muted-foreground">{course.summary}</p>}
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
              <li className="inline-flex items-center gap-1.5"><Layers className="size-3.5 text-accent-text" aria-hidden />{t('chapters', { n: course.chapterCount })}</li>
              <li className="inline-flex items-center gap-1.5"><ListChecks className="size-3.5 text-accent-text" aria-hidden />{t('lessons', { n: course.lessonCount })}</li>
              <li className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden /><time dateTime={course.updatedAt}>{t('updated', { date: formatDate(course.updatedAt, language) })}</time></li>
            </ul>
            {uniqueTags.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {uniqueTags.map(tag => <li key={tag.id}><Badge variant="secondary" className="font-normal text-muted-foreground"><Hash aria-hidden />{tag.name}</Badge></li>)}
              </ul>
            )}
          </div>
          {course.coverImageUrl && (
            <div className="overflow-hidden rounded-xl border border-border bg-muted">
              <img src={cloudImage(course.coverImageUrl, 1280)} alt="" className="aspect-[16/10] w-full object-cover" />
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <span className="flex items-center gap-2.5">
            <UserAvatar name={course.author.fullName} url={course.author.avatarUrl} className="size-9 text-xs" />
            <span className="flex flex-col leading-tight"><span className="text-sm font-semibold">{course.author.fullName}</span><span className="text-[11px] text-muted-foreground">{t('author')}</span></span>
            {course.viewer.canStart && course.author.id !== currentUserId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={messagingAuthor}
                onClick={() => void handleMessageAuthor(course.id)}
                className={cn('ml-1 rounded-full', touch)}
              >
                <MessageCircle aria-hidden />
                {mt('messageAuthor')}
              </Button>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
            <PriceChip amount={course.priceAmount} language={language} className="px-3 py-1 text-sm max-sm:self-start" />
            {course.viewer.enrolled
              ? continueLesson && <Button asChild className={cn('rounded-full px-5', touch)}><Link to={`/courses/${course.id}/lessons/${continueLesson.id}`}><PlayCircle aria-hidden />{t('continueAt', { title: continueLesson.title })}</Link></Button>
              : course.viewer.canStart && paid
                ? <Button type="button" className={cn('rounded-full px-5', touch)} disabled={actions.starting} onClick={() => authenticated ? void actions.buy() : actions.askLogin(`/courses/${course.id}`)}>{t('buy')}</Button>
                : course.viewer.canStart
                ? <Button type="button" className={cn('rounded-full px-5', touch)} disabled={actions.starting} onClick={() => authenticated ? void actions.start() : actions.askLogin(`/courses/${course.id}`)}><PlayCircle aria-hidden />{t('startLearning')}</Button>
                : <p className="text-sm text-muted-foreground">{t('ownerNote')}</p>}
            {firstPreview && <Button asChild variant="outline" className={cn('rounded-full px-5', touch)}><Link to={`/courses/${course.id}/lessons/${firstPreview.id}`}>{t('preview')}</Link></Button>}
          </div>
        </div>
        {progress && <div className="mt-4 flex flex-col gap-1.5 rounded-xl border border-border bg-background/70 p-3.5"><ProgressBar percent={progress.percent} label={t('progressLabel')} /><p className="text-xs font-medium text-muted-foreground">{t('progress', { x: progress.completed, y: progress.total, p: progress.percent })}</p></div>}
        {paid && !course.viewer.enrolled && course.viewer.canStart && <p className="mt-3 text-sm text-muted-foreground"><span aria-hidden>ⓘ </span>{t('noRefund')}</p>}
        {actions.startError && <p role="alert" className="mt-3 text-sm text-danger">{actions.startError}</p>}
        {messageError && <p role="alert" className="mt-3 text-sm text-danger">{messageError}</p>}
      </section>

      {course.description && <section aria-labelledby="course-intro" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 dark:shadow-none"><h2 id="course-intro" className="text-xl font-bold">{t('introTitle')}</h2><MarkdownContent content={course.description} language={language} /></section>}

      <section aria-labelledby="course-content" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="course-content" className="text-xl font-bold">{t('content')} <span className="text-sm font-normal text-muted-foreground">({t('chapters', { n: course.chapterCount })} · {t('lessons', { n: course.lessonCount })})</span></h2>
          <Button type="button" variant="outline" size="sm" className={touch} onClick={() => setOpen(allOpen ? new Set() : new Set(course.chapters.map(chapter => chapter.id)))}>{allOpen ? t('collapseAll') : t('expandAll')}</Button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-sm">
          {course.chapters.map(chapter => {
            const expanded = open.has(chapter.id)
            const stat = course.learning?.chapters.find(item => item.chapterId === chapter.id)
            return <section key={chapter.id} className="border-b border-border/75 last:border-b-0">
              <h3><button type="button" aria-expanded={expanded} onClick={() => setOpen(prev => { const next = new Set(prev); if (!next.delete(chapter.id)) next.add(chapter.id); return next })}
                className={cn('flex w-full cursor-pointer items-center gap-3 bg-muted/35 px-5 py-3.5 text-left text-sm font-semibold transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-ring', touch)}>
                <span className="min-w-0 flex-1"><span className="text-xs tracking-wide text-muted-foreground uppercase">{t('chapterN', { n: course.chapters.indexOf(chapter) + 1 })} · </span>{chapter.title}</span>
                {stat && <span className="text-xs font-normal text-muted-foreground">{t('chapterProgress', { x: stat.completed, y: stat.total })}</span>}
                <ChevronDown className={cn('size-4 shrink-0 transition-transform motion-reduce:transition-none', expanded && 'rotate-180')} aria-hidden />
              </button></h3>
              {expanded && <ul>{chapter.lessons.map(lesson => {
                const mode = lessonAccess(lesson, course.viewer, authenticated, paid)
                const done = course.learning?.completedLessonIds.includes(lesson.id)
                const body = <>{done ? <Check className="size-4 shrink-0 text-success" aria-label={t('done')} /> : mode === 'open' ? <PlayCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : <Lock className="size-4 shrink-0 text-muted-foreground" aria-label={t('lockedLesson')} />}
                  <span className="min-w-0 flex-1"><span className="block">{chapter.lessons.indexOf(lesson) + 1}. {lesson.title}</span>{lesson.summary && <span className="block text-xs text-muted-foreground">{lesson.summary}</span>}</span>
                  {lesson.preview && !course.viewer.enrolled && <Badge tone="sky" className="shrink-0">{t('preview')}</Badge>}</>
                const cls = cn('flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring', touch, mode === 'locked' && 'cursor-not-allowed opacity-70')
                return <li key={lesson.id} className="border-t border-border">{mode === 'open'
                  ? <Link to={`/courses/${course.id}/lessons/${lesson.id}`} className={cls}>{body}</Link>
                  : <button type="button" aria-disabled={mode === 'locked'} className={cls} onClick={() => { if (mode === 'login') actions.askLogin(`/courses/${course.id}/lessons/${lesson.id}`); else if (mode === 'buy') actions.askBuy(); else if (mode === 'start') void actions.start(lesson.id) }}>{body}</button>}</li>
              })}</ul>}
            </section>
          })}
        </div>
      </section>
    </main>}
  </CourseFrame>
}
