import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { MutableRefObject, ReactNode } from 'react'
import { Link, UNSAFE_DataRouterContext, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronRight, CircleAlert, ExternalLink, FileText, GraduationCap, Info, Layers, ListTree, Play, Plus, RefreshCw, Send, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useIsMobile } from '@/hooks/use-mobile'
import { EmptyState } from '../../../components/EmptyState'
import { courseErrorText, courseText } from '../../../data/courseI18n'
import { ApiError } from '../../../services/api/client'
import { authorActions } from '../../../services/articleService'
import { authorCourses, courseReadiness } from '../../../services/courseService'
import { fieldLabel } from '../AuthorBlogsPage'
import { CourseActionMenu, CourseStatusBadges, useCourseActions } from './courseActions'
import { CourseInfoPanel, type Guard } from './CourseInfoPanel'
import { CourseTree, sameSelection, type Selection } from './CourseTree'
import { LessonPanel } from './LessonPanel'
import type { ArticleOption } from '../../../types/articles'
import type { AuthorCourse, CourseFields } from '../../../types/courses'
import type { Language } from '../../../types/preferences'
import { BackToTopButton, scrollLabels } from '../../../components/BackToTopButton'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
type Load = 'loading' | 'ready' | 'notFound' | 'error'
type Blocker = { proceed: () => void; reset: () => void }

const selectionOf = (params: URLSearchParams): Selection =>
  params.get('lesson') ? { kind: 'lesson', id: params.get('lesson')! } : params.get('chapter') ? { kind: 'chapter', id: params.get('chapter')! }
    : params.get('newLesson') ? { kind: 'newLesson', chapterId: params.get('newLesson')! } : params.get('newChapter') ? { kind: 'newChapter' } : { kind: 'course' }
const paramsOf = (s: Selection): Record<string, string> => s.kind === 'lesson' ? { lesson: s.id } : s.kind === 'chapter' ? { chapter: s.id } : s.kind === 'newLesson' ? { newLesson: s.chapterId } : s.kind === 'newChapter' ? { newChapter: '1' } : {}

/**
 * Blocks in-app navigation to another route (Sidebar, Back) while an item is dirty: save first, and if that fails ask before dropping it.
 * Needs a data router (see main.tsx); query-only changes (tree selection) are handled by `select`.
 */
function LeaveGuard({ guard, onFailed }: { guard: MutableRefObject<Guard | null>; onFailed: (blocker: Blocker) => void }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => Boolean(guard.current?.dirty) && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    void guard.current!.save().then(ok => { if (ok) { guard.current = null; blocker.proceed() } else onFailed(blocker) })
  }, [blocker, guard, onFailed])
  return null
}

/** Chapter panel: only a title (the API has no chapter description) plus the lessons it holds. `existing` null = a new chapter. */
function ChapterPanel({ language, existing, chapterNumber, readOnly, busy, guard, onSave, onPick, onAddLesson }: { language: Language; existing: AuthorCourse['chapters'][number] | null; chapterNumber: number | null; readOnly: boolean; busy: boolean; guard: MutableRefObject<Guard | null>; onSave: (title: string) => Promise<boolean>; onPick: (id: string) => void; onAddLesson?: () => void }) {
  const t = courseText(language)
  const [title, setTitle] = useState(existing?.title ?? '')
  const [problem, setProblem] = useState('')
  const dirty = title !== (existing?.title ?? '')
  const save = async () => { if (!title.trim()) { setProblem(t('chapterRequired')); return false } setProblem(''); return existing && !dirty ? true : onSave(title.trim()) }
  useEffect(() => { guard.current = { dirty: dirty && !readOnly && (existing !== null || title.trim() !== ''), save } })
  return <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-5 py-4 sm:px-6">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
          <Layers aria-hidden className="size-4" />
        </span>
        <div className="flex flex-col">
          <h2 className="text-base font-bold text-foreground">{existing && chapterNumber ? t('chapterN', { n: chapterNumber }) : t('addChapter')}</h2>
          <span className="text-xs text-muted-foreground">{existing ? (language === 'vi' ? `${existing.lessons.length} bài học trong chương này` : `${existing.lessons.length} lessons in this chapter`) : (language === 'vi' ? 'Đặt tên ngắn gọn, rõ ràng cho chương mới' : 'Give this new chapter a clear, concise title')}</span>
        </div>
      </div>
      {dirty && !readOnly && <span className="inline-flex items-center gap-1.5 rounded-full border border-tone-amber-border bg-tone-amber-bg px-2.5 py-0.5 text-xs font-semibold text-tone-amber-fg">
        <span aria-hidden className="size-1.5 rounded-full bg-current" />
        {language === 'vi' ? 'Chưa lưu' : 'Unsaved'}
      </span>}
    </div>
    <form className="flex flex-col gap-2.5 p-5 sm:p-6" onSubmit={e => { e.preventDefault(); void save() }}>
      <Label htmlFor="chapter-title" className={fieldLabel}>{t('chapterTitle')} *</Label>
      <div className="flex flex-wrap gap-2">
        <Input id="chapter-title" value={title} maxLength={255} readOnly={readOnly || busy}
          placeholder={language === 'vi' ? 'Ví dụ: Chương 1 — Khởi động với Spring Boot' : 'e.g. Chapter 1 — Getting Started with Spring Boot'}
          className={`h-10 min-w-0 flex-1 rounded-xl bg-background font-medium ${touch}`} aria-invalid={problem ? true : undefined} aria-describedby={problem ? 'chapter-title-error' : undefined} onChange={e => { setTitle(e.target.value); setProblem('') }} />
        {!readOnly && <Button type="submit" className={`h-10 rounded-full px-6 ${touch}`} disabled={busy}>{t('save')}</Button>}
      </div>
      {problem && <p id="chapter-title-error" role="alert" className="text-xs text-danger">{problem}</p>}
    </form>
    {existing && <div className="flex flex-col gap-3 border-t border-border bg-muted/10 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-[.05em] text-muted-foreground">{language === 'vi' ? 'Bài học trong chương' : 'Lessons in chapter'} ({existing.lessons.length})</span>
        {!readOnly && onAddLesson && <Button type="button" size="sm" variant="outline" className={`rounded-full bg-card ${touch}`} disabled={busy} onClick={onAddLesson}><Plus className="size-3.5" />{language === 'vi' ? 'Tạo bài học mới' : 'Create lesson'}</Button>}
      </div>
      {existing.lessons.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {existing.lessons.map((lesson, idx) => <li key={lesson.id}>
            <button type="button" onClick={() => onPick(lesson.id)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-primary-soft/20 focus-visible:ring-2 focus-visible:ring-ring ${touch}`}>
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold tabular-nums text-muted-foreground">{String(idx + 1).padStart(2, '0')}</span>
              {lesson.hasVideo ? <Play aria-hidden className="size-4 shrink-0 text-accent-text" /> : <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 font-medium text-foreground [overflow-wrap:anywhere]">{lesson.title}</span>
              {lesson.preview && <Badge tone="green">{t('previewBadge')}</Badge>}
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>)}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center">
          <p className="text-sm font-medium text-foreground">{language === 'vi' ? 'Chương này chưa có bài học nào' : 'This chapter has no lessons yet'}</p>
          <p className="mt-1 text-xs text-muted-foreground">{language === 'vi' ? 'Thêm ít nhất một bài học (video hoặc nội dung Markdown) trước khi gửi duyệt.' : 'Add at least one lesson (video or Markdown content) before submitting.'}</p>
        </div>
      )}
    </div>}
  </Card>
}

export function CourseEditorPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = courseText(language)
  const { id } = useParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [params, setParams] = useSearchParams()
  const [course, setCourse] = useState<AuthorCourse | null>(null)
  const [status, setStatus] = useState<Load>(id ? 'loading' : 'ready')
  const [options, setOptions] = useState<{ topics: ArticleOption[]; tags: ArticleOption[] }>({ topics: [], tags: [] })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [payoutPrompt, setPayoutPrompt] = useState(0)
  const [message, setMessage] = useState('')
  const [notReady, setNotReady] = useState(false)
  const [structureOpen, setStructureOpen] = useState(false)
  const [leaveTo, setLeaveTo] = useState<Selection | 'list' | 'route' | null>(null)
  const [removal, setRemoval] = useState<{ kind: 'chapter' | 'lesson'; id: string; name: string; hard: boolean } | null>(null)
  const guard = useRef<Guard | null>(null)
  const blocked = useRef<Blocker | null>(null)
  const inflight = useRef(false)
  const createKey = useRef<{ key: string; body: string } | null>(null)
  const loadedId = useRef<string | null>(null)
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  const failedLeave = useCallback((blocker: Blocker) => { blocked.current = blocker; setLeaveTo('route') }, [])

  const apply = useCallback((next: AuthorCourse) => { loadedId.current = next.id; setCourse(next) }, [])
  const load = useCallback(async (courseId: string) => {
    setStatus('loading'); setError('')
    try { apply(await authorCourses.detail(courseId)); setStatus('ready') }
    catch (e) { setStatus(e instanceof ApiError && e.status === 404 ? 'notFound' : 'error'); setError(courseErrorText(e, language, t('loadError'))) }
  }, [apply, language])
  // After the first create the URL switches /new → /:id/edit; that course is already loaded.
  useEffect(() => { if (id && loadedId.current !== id) void load(id) }, [id, load])
  useEffect(() => { authorCourses.options().then(o => setOptions({ topics: o.topics.content, tags: o.tags.content }), () => {}) }, [])

  const matrix = course ? authorActions(course) : null
  const readOnly = Boolean(matrix?.readOnly)
  const actions = useCourseActions(language, (_action, updated) => {
    if (!updated) { navigate('/author/courses'); return }
    apply(updated); setMessage(t('actionDone'))
  })
  const selection = selectionOf(params)
  const dirty = () => Boolean(guard.current?.dirty)
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (guard.current?.dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  // One write at a time; a late response of an older write can never overwrite a newer tree.
  const write = async (action: () => Promise<boolean | void>) => {
    if (inflight.current) return false
    inflight.current = true; setBusy(true); setError(''); setMessage('')
    try { return (await action()) !== false } catch (e) { handle(e); return false }
    finally { inflight.current = false; setBusy(false) }
  }
  const handle = (e: unknown) => {
    if (e instanceof ApiError && e.code === 'COURSE_PAYOUT_ACCOUNT_REQUIRED') { setPayoutPrompt(n => n + 1); return }
    setError(courseErrorText(e, language, t('loadError')))
    if (course && e instanceof ApiError && (e.code === 'COURSE_ORDER_INVALID' || e.code === 'COURSE_NOT_EDITABLE')) void authorCourses.detail(course.id).then(apply, () => {})
  }

  const go = (next: Selection) => { setStructureOpen(false); setParams(paramsOf(next), { replace: false }) }
  // Leaving an item saves it first; if that fails the Author decides (wireframe 3a-3).
  const select = async (next: Selection) => {
    if (sameSelection(next, selection)) { setStructureOpen(false); return }
    if (dirty()) { if (!(await guard.current!.save())) { setLeaveTo(next); return } }
    go(next)
  }
  const leaveList = async (e: React.MouseEvent) => {
    if (!dirty()) return
    e.preventDefault()
    if (await guard.current!.save()) navigate('/author/courses'); else setLeaveTo('list')
  }

  const saveInfo = (fields: Partial<CourseFields>) => write(async () => {
    if (!course) {
      const body = { action: 'SAVE' as const, ...fields }
      const json = JSON.stringify(body)
      if (createKey.current?.body !== json) createKey.current = { key: crypto.randomUUID(), body: json }
      const created = await authorCourses.create(body, createKey.current.key)
      // The form is saved: clear the guard so the route change below is not treated as leaving a dirty item.
      apply(created); guard.current = null; navigate(`/author/courses/${created.id}/edit`, { replace: true })
      return
    }
    apply(await authorCourses.update(course.id, { action: 'SAVE', ...fields })); setMessage(t('saved'))
  })
  const saveChapter = (title: string) => write(async () => {
    if (!course) return
    if (selection.kind === 'chapter') { apply(await authorCourses.editChapter(course.id, selection.id, title)); setMessage(t('saved')); return }
    const next = await authorCourses.addChapter(course.id, title)
    apply(next); setParams({ chapter: next.chapters[next.chapters.length - 1].id }, { replace: true })
  })
  const lessonSaved = async (lesson: { id: string }, created: boolean) => {
    if (!course) return
    apply(await authorCourses.detail(course.id)); setMessage(t('saved'))
    if (created) setParams({ lesson: lesson.id }, { replace: true })
  }
  const move = (kind: 'chapter' | 'lesson', itemId: string, direction: -1 | 1) => void write(async () => {
    if (!course) return
    const swap = (ids: string[]) => { const i = ids.indexOf(itemId); const j = i + direction; if (i < 0 || j < 0 || j >= ids.length) return ids; const next = [...ids]; [next[i], next[j]] = [next[j], next[i]]; return next }
    if (kind === 'chapter') apply(await authorCourses.reorderChapters(course.id, swap(course.chapters.map(c => c.id))))
    else { const chapter = course.chapters.find(c => c.lessons.some(l => l.id === itemId))!; apply(await authorCourses.reorderLessons(course.id, chapter.id, swap(chapter.lessons.map(l => l.id)))) }
  })
  const askRemove = (kind: 'chapter' | 'lesson', itemId: string, name: string) => {
    const live = course?.publishedVersion?.chapters
    const published = kind === 'chapter' ? live?.some(c => c.id === itemId) : live?.some(c => c.lessons.some(l => l.id === itemId))
    setRemoval({ kind, id: itemId, name, hard: !published })
  }
  const remove = () => {
    const target = removal
    setRemoval(null)
    if (!target || !course) return
    void write(async () => {
      apply(target.kind === 'chapter' ? await authorCourses.deleteChapter(course.id, target.id) : await authorCourses.deleteLesson(course.id, target.id))
      if ((selection.kind === 'chapter' || selection.kind === 'lesson') && selection.id === target.id) setParams({}, { replace: true })
    })
  }
  // The panel saves first, outside the write lock (its own save takes that lock); never while an image is still uploading.
  const submit = async () => {
    if (!course || inflight.current || uploading) return
    setNotReady(false)
    if (dirty() && !(await guard.current!.save())) return
    void write(submitNow)
  }
  const submitNow = async () => {
    if (!course) return false
    try { apply(await authorCourses.update(course.id, { action: 'SUBMIT' })); setMessage(t('submitted')) }
    catch (e) { if (e instanceof ApiError && e.code === 'COURSE_NOT_READY') { setNotReady(true); setError(t('notReady')) } else throw e }
  }

  if (status === 'loading') return <main className="tw-page mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8" aria-busy="true"><Skeleton className="h-8 w-72 max-w-full" /><div className="grid gap-6 lg:grid-cols-[320px_1fr]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div></main>
  if (status !== 'ready') return <main className="tw-page mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
    {status === 'notFound'
      ? <EmptyState icon={AlertTriangle} title={t('notFound')} action={<Button asChild className={touch}><Link to="/author/courses">{t('backToList')}</Link></Button>} />
      : <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">{error}<Button variant="outline" size="sm" className={touch} onClick={() => id && void load(id)}><RefreshCw />{t('retry')}</Button></div>}
  </main>

  const guardElement = dataRouter && <LeaveGuard guard={guard} onFailed={failedLeave} />
  const back = <Link to="/author/courses" onClick={e => void leaveList(e)} className={`inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${touch}`}><ArrowLeft aria-hidden className="size-3.5" />{t('back')}</Link>
  if (!course) return <main className="tw-page flex w-full flex-col">
    <header className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3.5 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          {back}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text"><GraduationCap aria-hidden className="size-3.5" />{t('kicker')}</span>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{t('newTitle')}</h1>
          <p className="text-sm text-muted-foreground">{language === 'vi' ? 'Hoàn thành thông tin cốt lõi trước, sau đó bạn sẽ xây dựng chương trình học và bài giảng chi tiết.' : 'Complete the core details first, then build your chapters and lessons.'}</p>
        </div>
        <div aria-hidden className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 font-semibold text-accent-text">
            <span className="tabular-nums">1.</span>{language === 'vi' ? 'Thông tin cơ bản' : 'Basic info'}
          </span>
          <span className="hidden h-px w-6 bg-border sm:inline-block" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1 font-medium text-muted-foreground">
            <span className="tabular-nums">2.</span>{language === 'vi' ? 'Ảnh bìa, chương & bài học' : 'Cover, chapters & lessons'}
          </span>
        </div>
      </div>
    </header>
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      <CourseInfoPanel language={language} course={null} options={options} readOnly={false} busy={busy} guard={guard} onSave={saveInfo} error={error} onUploading={setUploading} payoutPrompt={payoutPrompt} />
    </div>
    {guardElement}
  </main>

  const wf = course.workflowStatus, pub = course.publicationStatus
  const live = course.publishedVersion
  const banner: [string, ReactNode, ReactNode?] | null = pub === 'REMOVED' ? ['border-tone-rose-border bg-tone-rose-bg text-tone-rose-fg', course.moderationNote ? t('removedBanner', { note: course.moderationNote }) : t('removedBannerNoNote')]
    : wf === 'PENDING' ? ['border-tone-amber-border bg-tone-amber-bg text-tone-amber-fg', t('pendingBanner'), <Button size="sm" variant="outline" className={touch} disabled={actions.busy} onClick={() => actions.ask('withdraw', course)}>{t('withdraw')}</Button>]
      : pub === 'HIDDEN' ? ['border-tone-rose-border bg-tone-rose-bg text-tone-rose-fg', t('hiddenBanner')]
        : pub === 'AUTHOR_HIDDEN' ? ['border-tone-slate-border bg-tone-slate-bg text-tone-slate-fg', t('authorHiddenBanner'), <Button size="sm" variant="outline" className={touch} disabled={actions.busy} onClick={() => actions.ask('unhide', course)}>{t('unhide')}</Button>]
          : wf === 'CHANGES_REQUESTED' ? ['border-tone-sky-border bg-tone-sky-bg text-tone-sky-fg', course.moderationNote ? t('changesBanner', { note: course.moderationNote }) : t('changesBannerNoNote')]
            : live && wf !== 'PUBLISHED' ? ['border-tone-blue-border bg-tone-blue-bg text-tone-blue-fg', t('liveBanner', { n: live.versionNumber })] : null

  const chapterIndex = (chapterId: string) => course.chapters.findIndex(c => c.id === chapterId)
  const lessonChapter = selection.kind === 'lesson' ? course.chapters.find(c => c.lessons.some(l => l.id === selection.id)) : undefined
  const chapter = selection.kind === 'chapter' ? course.chapters.find(c => c.id === selection.id) : undefined
  const missingItem = (selection.kind === 'lesson' && !lessonChapter) || (selection.kind === 'chapter' && !chapter) || (selection.kind === 'newLesson' && chapterIndex(selection.chapterId) < 0)
  const current: Selection = missingItem ? { kind: 'course' } : selection
  const currentName = current.kind === 'lesson' ? lessonChapter!.lessons.find(l => l.id === current.id)!.title : current.kind === 'chapter' ? chapter!.title : current.kind === 'newChapter' ? t('addChapter') : current.kind === 'newLesson' ? t('addLesson') : t('courseInfo')
  const lockedTree = busy || readOnly || uploading
  const tree = <CourseTree language={language} course={course} selected={current} locked={lockedTree} onSelect={next => void select(next)} onMove={move} onDelete={askRemove} />
  const panelKey = JSON.stringify(current)

  const panel = current.kind === 'course'
    ? <CourseInfoPanel key={`${course.id}:${course.updatedAt}`} language={language} course={course} options={options} readOnly={readOnly} busy={busy} guard={guard} onSave={saveInfo} onUploading={setUploading} payoutPrompt={payoutPrompt} />
    : current.kind === 'chapter' || current.kind === 'newChapter'
      ? <ChapterPanel key={`${panelKey}:${chapter?.title}`} language={language} existing={chapter ?? null} chapterNumber={chapter ? chapterIndex(chapter.id) + 1 : null} readOnly={readOnly} busy={busy} guard={guard} onSave={saveChapter} onPick={lessonId => void select({ kind: 'lesson', id: lessonId })} onAddLesson={chapter ? () => void select({ kind: 'newLesson', chapterId: chapter.id }) : undefined} />
      : <LessonPanel key={panelKey} language={language} course={course} lessonId={current.kind === 'lesson' ? current.id : null} chapterId={current.kind === 'lesson' ? lessonChapter!.id : current.chapterId}
        chapterNumber={(current.kind === 'lesson' ? course.chapters.indexOf(lessonChapter!) : chapterIndex(current.chapterId)) + 1} readOnly={readOnly} busy={busy} guard={guard} onSaved={lessonSaved} onUploading={setUploading} />

  const readiness = courseReadiness(course)
  const missing = notReady ? readiness : []
  const missingText = (m: ReturnType<typeof courseReadiness>[number]) => m.kind === 'noChapter' ? t('rNoChapter') : m.kind === 'summary' ? t('rSummary') : m.kind === 'description' ? t('rDescription')
    : m.kind === 'emptyChapter' ? t('rEmptyChapter', { name: course.chapters.find(c => c.id === m.chapterId)?.title ?? '' }) : t('rImages', { n: m.count })
  const missingTarget = (m: ReturnType<typeof courseReadiness>[number]): Selection => m.kind === 'emptyChapter' ? { kind: 'chapter', id: m.chapterId } : m.kind === 'noChapter' ? { kind: 'newChapter' } : { kind: 'course' }
  const savedAt = t('savedAt', { time: new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', { timeStyle: 'short' }).format(new Date(course.updatedAt)) })
  const readinessCard = !readOnly && (readiness.length === 0 ? (
    <div className="flex items-start gap-2.5 rounded-2xl border border-tone-green-border bg-tone-green-bg/60 px-4 py-3 text-xs text-tone-green-fg">
      <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="flex flex-col gap-0.5">
        <span className="font-bold">{language === 'vi' ? 'Sẵn sàng gửi duyệt' : 'Ready to submit'}</span>
        <span className="text-tone-green-fg/90">{language === 'vi' ? 'Khóa học đã đủ các mục cần thiết.' : 'All required course items are complete.'}</span>
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-2 rounded-2xl border border-tone-amber-border bg-tone-amber-bg/40 p-3.5 text-xs text-tone-amber-fg">
      <span className="inline-flex items-center gap-1.5 font-bold">
        <CircleAlert aria-hidden className="size-4 shrink-0" />
        {language === 'vi' ? `Cần hoàn thiện (${readiness.length})` : `Before submitting (${readiness.length})`}
      </span>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {readiness.map((m, i) => <li key={i}>
          <button type="button" onClick={() => void select(missingTarget(m))} className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-0 bg-card/80 px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring ${touch}`}>
            <span className="min-w-0 [overflow-wrap:anywhere]">{missingText(m)}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        </li>)}
      </ul>
    </div>
  ))

  return <main className={`tw-page flex w-full flex-col ${isMobile && !readOnly ? 'pb-24' : ''}`}>
    <header className="tv-hero-wash sticky top-16 z-10 w-full border-b border-border backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2.5 px-4 py-3.5 sm:px-6 lg:px-8">
        {back}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">{course.title}</h1>
          <CourseStatusBadges course={course} language={language} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-card/80 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">{savedAt}</span>
            {course.id && <Button asChild variant="outline" size="sm" className={`rounded-full bg-card/85 ${touch}`}><Link to={`/author/courses/${course.id}/students`}><Users />{t('studentsTitle')}</Link></Button>}
            {live && !isMobile && <Button asChild variant="outline" size="sm" className={`rounded-full bg-card/85 ${touch}`}><Link to={`/courses/${course.id}`} target="_blank" rel="noopener"><ExternalLink />{t('previewCourse')}</Link></Button>}
            {!readOnly && !isMobile && <Button size="sm" className={`rounded-full ${touch}`} disabled={busy || uploading} onClick={() => void submit()}><Send />{t('submit')}</Button>}
            <CourseActionMenu course={course} language={language} onAsk={actions.ask} disabled={actions.busy} />
          </div>
        </div>
      </div>
    </header>

    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      {banner && <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${banner[0]}`}><span className="inline-flex items-start gap-2 [overflow-wrap:anywhere]"><Info aria-hidden className="mt-0.5 size-4 shrink-0" />{banner[1]}</span>{banner[2]}</div>}
      {(error || actions.error) && <div role="alert" className="flex flex-col gap-2 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
        <div className="flex flex-wrap items-center justify-between gap-3"><span>{error || actions.error}</span><Button size="sm" variant="outline" className={`rounded-lg ${touch}`} onClick={() => void load(course.id)}><RefreshCw />{t('reload')}</Button></div>
        {missing.length > 0 && <ul className="m-0 flex list-none flex-col gap-1 p-0">{missing.map((m, i) => <li key={i}><Button variant="link" className={`h-auto p-0 text-left text-danger underline ${touch}`} onClick={() => void select(missingTarget(m))}>{missingText(m)}</Button></li>)}</ul>}
      </div>}
      {message && <p role="status" className="rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm text-tone-green-fg">{message}</p>}

      {isMobile && <Button variant="outline" className="h-11 justify-start rounded-xl bg-card" onClick={() => setStructureOpen(true)}><ListTree />{t('structureSheet', { name: currentName })}</Button>}
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {!isMobile && <div className="flex flex-col gap-3.5 lg:sticky lg:top-44">{tree}{readinessCard}</div>}
        <div key={panelKey} className="tv-panel-enter min-w-0">{panel}</div>
      </div>
    </div>

    {isMobile && !readOnly && <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 border-t border-border bg-card/95 p-3 backdrop-blur-md">
      <span className="text-xs font-medium text-muted-foreground tabular-nums">{savedAt}</span>
      <Button className="h-11 rounded-full" disabled={busy || uploading} onClick={() => void submit()}><Send />{t('submit')}</Button>
    </div>}

    <Sheet open={isMobile && structureOpen} onOpenChange={setStructureOpen}>
      <SheetContent side="bottom" closeLabel={t('close')} className="max-h-[85svh] gap-0">
        <SheetHeader className="border-b border-border p-4 pr-14"><SheetTitle>{t('structure')}</SheetTitle></SheetHeader>
        <div className="overflow-y-auto p-4">{tree}</div>
      </SheetContent>
    </Sheet>

    <AlertDialog open={removal !== null} onOpenChange={open => { if (!open) setRemoval(null) }}>
      {removal && <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{removal.kind === 'chapter' ? t('deleteChapter') : t('deleteLesson')}</AlertDialogTitle>
          <AlertDialogDescription className="[overflow-wrap:anywhere]">{t(removal.hard ? 'deleteHardItem' : 'deleteSoftItem', { name: removal.name })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>{t('cancel')}</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={remove}>{removal.hard ? t('deleteHard') : t('remove')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>}
    </AlertDialog>

    <AlertDialog open={leaveTo !== null} onOpenChange={open => { if (!open) { if (leaveTo === 'route') blocked.current?.reset(); setLeaveTo(null) } }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t('leaveTitle')}</AlertDialogTitle><AlertDialogDescription>{t('leaveText')}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('stay')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => { const to = leaveTo!; setLeaveTo(null); guard.current = null; if (to === 'route') blocked.current?.proceed(); else if (to === 'list') navigate('/author/courses'); else go(to) }}>{t('leave')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {actions.elements}
    {guardElement}
    <BackToTopButton {...scrollLabels(language)} className="bottom-6 max-md:bottom-24" />
  </main>
}
