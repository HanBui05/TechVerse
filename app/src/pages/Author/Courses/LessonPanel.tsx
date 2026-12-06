import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import { Columns2, Eye, FileText, PanelLeft, PlayCircle, RefreshCw, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { courseErrorText, courseText } from '../../../data/courseI18n'
import { ApiError } from '../../../services/api/client'
import { imageSources } from '../../../services/articleService'
import { authorCourses, lessonChangedFields, videoLink, youtubeId } from '../../../services/courseService'
import { fieldLabel } from '../AuthorBlogsPage'
import { CourseAiSheet, aiSessionKey, type AiLessonDraft } from './CourseAiSheet'
import { MarkdownComposer } from './MarkdownComposer'
import type { Guard } from './CourseInfoPanel'
import type { AuthorCourse, Lesson, LessonFields, LessonWrite } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const EMPTY: LessonFields = { title: '', summary: '', content: '', videoUrl: '', preview: false }
const fieldsOf = (l: Lesson): LessonFields => ({ title: l.title, summary: l.summary ?? '', content: l.content ?? '', videoUrl: l.video ? videoLink(l.video.videoId) : '', preview: l.preview })
type Key = 'title' | 'video' | 'content'

type Props = {
  language: Language; course: AuthorCourse; lessonId: string | null; chapterId: string; chapterNumber: number; readOnly: boolean; busy: boolean
  guard: MutableRefObject<Guard | null>; onUploading: (uploading: boolean) => void
  /** The lesson was created/updated: the shell reloads the tree (and selects a created lesson). */
  onSaved: (lesson: Lesson, created: boolean) => Promise<void>
}

export function LessonPanel({ language, course, lessonId, chapterId, chapterNumber, readOnly, busy, guard, onSaved, onUploading }: Props) {
  const t = courseText(language)
  const uid = useId()
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(lessonId ? 'loading' : 'ready')
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState<LessonFields>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState<'preview' | 'published'>('preview')
  const [studioLayout, setStudioLayout] = useState<'split' | 'write' | 'read'>('split')
  const [published, setPublished] = useState<Lesson | null>(null)
  const [trusted, setTrusted] = useState<Set<string>>(() => new Set())
  const [aiOpen, setAiOpen] = useState(false)
  const [aiDraft, setAiDraft] = useState<{ id: string; content: string } | null>(null)
  const [pendingDraft, setPendingDraft] = useState<AiLessonDraft | null>(null)
  const createKey = useRef<{ key: string; body: string } | null>(null)
  const inLive = Boolean(lessonId && course.publishedVersion?.chapters.some(c => c.lessons.some(l => l.id === lessonId)))
  const [uploading, setUploadingState] = useState(false)
  const setUploading = (next: boolean) => { setUploadingState(next); onUploading(next) }
  const locked = readOnly || busy || saving || uploading

  const load = useCallback(async () => {
    if (!lessonId) return
    setState('loading'); setLoadError('')
    try {
      const next = await authorCourses.lesson(course.id, lessonId)
      setLesson(next); setForm(fieldsOf(next))
      const flagged = new Set(next.imageIssues.map(issue => issue.source))
      setTrusted(new Set(imageSources(next.content ?? '').filter(url => !flagged.has(url))))
      setState('ready')
    } catch (e) { setLoadError(courseErrorText(e, language, t('lessonError'))); setState('error') }
  }, [course.id, lessonId, language])
  useEffect(() => { void load() }, [load])
  // The live tab reads the snapshot of the published version on demand.
  useEffect(() => {
    if (view !== 'published' || !lessonId || !course.publishedVersion || published) return
    authorCourses.lesson(course.id, lessonId, course.publishedVersion.id).then(setPublished, () => setView('preview'))
  }, [view, lessonId, course.id, course.publishedVersion, published])

  const set = <K extends keyof LessonFields>(key: K, value: LessonFields[K]) => { setForm(old => ({ ...old, [key]: value })); setErrors({}); setError('') }
  const diff = lesson ? lessonChangedFields(form, lesson) : null
  const dirty = diff ? Object.keys(diff).length > 0 : JSON.stringify(form) !== JSON.stringify(EMPTY)

  const save = async (): Promise<boolean> => {
    if (uploading) return false
    const next: Partial<Record<Key, string>> = {}
    if (!form.title.trim()) next.title = t('titleRequired')
    if (!form.videoUrl.trim() && !form.content.trim()) next.content = t('needVideoOrContent')
    setErrors(next); setError('')
    if (Object.keys(next).length) return false
    if (lesson && !dirty) return true
    const ai = aiDraft && aiDraft.content === form.content ? { aiGenerationId: aiDraft.id } : {}
    setSaving(true)
    try {
      if (lesson) {
        const saved = await authorCourses.updateLesson(course.id, lesson.id, { ...diff, ...ai })
        setLesson(saved) // new diff baseline: editing back to the old value must still be sent
        await onSaved(saved, false)
      } else {
        const body: LessonWrite = { title: form.title, preview: form.preview, ...(form.summary.trim() ? { summary: form.summary } : {}), ...(form.content.trim() ? { content: form.content } : {}), ...(form.videoUrl.trim() ? { videoUrl: form.videoUrl.trim() } : {}), ...ai }
        const json = JSON.stringify(body)
        // Same key only for a byte-identical retry; a changed body needs a fresh key or the server answers COURSE_KEY_CONFLICT.
        if (createKey.current?.body !== json) createKey.current = { key: crypto.randomUUID(), body: json }
        const saved = await authorCourses.createLesson(course.id, chapterId, body, createKey.current.key)
        // All new lessons of a chapter share this AI key; clear it or the next new lesson reopens this form.
        sessionStorage.removeItem(aiSessionKey(course.id, `new:${chapterId}`))
        await onSaved(saved, true)
      }
      setAiDraft(null)
      return true
    } catch (e) {
      const text = courseErrorText(e, language, t('loadError'))
      const code = e instanceof ApiError ? e.code : undefined
      if (code === 'LESSON_VIDEO_INVALID') setErrors({ video: text })
      else if (code === 'LESSON_CONTENT_REQUIRED') setErrors({ content: text })
      else setError(text)
      return false
    } finally { setSaving(false) }
  }
  useEffect(() => { guard.current = { dirty: dirty && !readOnly && state === 'ready', save } })

  const applyDraft = (draft: AiLessonDraft) => {
    setForm(old => ({ ...old, title: draft.title, summary: draft.summary, content: draft.content }))
    setAiDraft({ id: draft.generationId, content: draft.content }); setErrors({}); setError(''); setAiOpen(false); setPendingDraft(null)
  }
  const useDraft = (draft: AiLessonDraft) => form.content.trim() ? setPendingDraft(draft) : applyDraft(draft)

  if (state === 'loading') return <div aria-busy="true" aria-label={t('lessonLoading')} className="flex flex-col gap-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full" /></div>
  if (state === 'error') return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">{loadError}<Button size="sm" variant="outline" className={touch} onClick={() => void load()}><RefreshCw />{t('retry')}</Button></div>

  const videoId = youtubeId(form.videoUrl)
  const allowed = (src: string) => trusted.has(src) && src.startsWith('https://res.cloudinary.com/')
  const showing = view === 'published' && published ? published : null
  const describe = (key: Key) => errors[key] ? { 'aria-invalid': true, 'aria-describedby': `${uid}-${key}-error` } : {}
  const fieldError = (key: Key) => errors[key] && <p id={`${uid}-${key}-error`} role="alert" className="text-xs text-danger">{errors[key]}</p>

  return <div className="flex flex-col gap-5">
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
            <FileText aria-hidden className="size-4" />
          </span>
          <h2 className="text-base font-bold text-foreground">{t('lessonOf', { n: chapterNumber })}</h2>
          {lesson?.aiAssisted && <span className="inline-flex items-center gap-1 rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text"><Sparkles aria-hidden className="size-3" />{t('aiBadge')}</span>}
          {dirty && !readOnly && <span className="inline-flex items-center gap-1.5 rounded-full border border-tone-amber-border bg-tone-amber-bg px-2.5 py-0.5 text-xs font-semibold text-tone-amber-fg">
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {language === 'vi' ? 'Chưa lưu' : 'Unsaved'}
          </span>}
        </div>
        {!readOnly && <Button size="sm" className={`rounded-full px-5 ${touch}`} disabled={locked} onClick={() => void save()}>{t('save')}</Button>}
      </div>
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${uid}-title`} className={fieldLabel}>{t('lessonTitle')} *</Label>
            <span className="text-xs tabular-nums text-muted-foreground">{form.title.length}/255</span>
          </div>
          <Input id={`${uid}-title`} value={form.title} maxLength={255} readOnly={locked}
            placeholder={language === 'vi' ? 'Ví dụ: Cài đặt JDK & Cấu hình dự án Spring Boot đầu tiên' : 'e.g. Installing JDK & Setting Up Your First Spring Boot Project'}
            className={`h-10 rounded-xl bg-background font-medium ${touch}`} onChange={e => set('title', e.target.value)} {...describe('title')} />
          {fieldError('title')}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-2"><Label htmlFor={`${uid}-summary`} className={fieldLabel}>{t('lessonSummary')}</Label><span className="text-xs tabular-nums text-muted-foreground">{form.summary.length}/500</span></div>
          <Textarea id={`${uid}-summary`} rows={2} maxLength={500} readOnly={locked}
            placeholder={language === 'vi' ? 'Mô tả ngắn trọng tâm bài học để hiện ở mục lục khóa học...' : 'Short takeaway shown in the course syllabus...'}
            className="max-h-32 overflow-y-auto rounded-xl bg-background text-sm" value={form.summary} onChange={e => set('summary', e.target.value)} />
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/20 p-4 md:col-span-7">
            <span className="inline-flex items-center gap-1.5"><PlayCircle aria-hidden className="size-3.5 text-accent-text" /><Label htmlFor={`${uid}-video`} className={fieldLabel}>{t('video')}</Label></span>
            <div className="flex flex-wrap gap-2">
              <Input id={`${uid}-video`} type="url" inputMode="url" value={form.videoUrl} maxLength={2048} readOnly={locked} placeholder="https://youtu.be/…" className={`h-9 min-w-0 flex-1 rounded-lg bg-background ${touch}`} onChange={e => set('videoUrl', e.target.value)} {...describe('video')} />
              {form.videoUrl && <Button type="button" variant="outline" size="sm" className={`h-9 rounded-lg ${touch}`} disabled={locked} onClick={() => set('videoUrl', '')}><X />{t('removeVideo')}</Button>}
            </div>
            {fieldError('video')}
            <p className="text-xs text-muted-foreground"><span aria-hidden>ⓘ </span>{t('videoHelp')}</p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/20 p-4 md:col-span-5">
            <Checkbox id={`${uid}-preview`} checked={form.preview} disabled={locked} className="mt-0.5" onCheckedChange={checked => set('preview', checked === true)} />
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-preview`} className="cursor-pointer text-sm font-semibold">{t('previewLesson')}</Label>
              <span className="text-xs leading-relaxed text-muted-foreground"><span aria-hidden>ⓘ </span>{t('previewHelp')}</span>
            </div>
          </div>
        </div>

        {videoId && <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-muted shadow-xs">
          <iframe title={t('videoPreviewTitle')} src={`https://www.youtube-nocookie.com/embed/${videoId}`} className="size-full" loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>}
        {error && <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      </div>
    </Card>

    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-foreground">{t('content')}</span>
          <span className="text-xs text-muted-foreground">{language === 'vi' ? 'Bài học cần có ít nhất video YouTube hoặc nội dung văn bản' : 'A lesson must include either a YouTube video or written content'}</span>
        </div>
        <div role="group" aria-label={language === 'vi' ? 'Bố cục soạn bài học' : 'Lesson editor layout'} className="hidden items-center gap-1 rounded-xl border border-border/80 bg-muted/50 p-1 lg:flex">
          {([
            { id: 'split', icon: Columns2, label: language === 'vi' ? 'Chia đôi' : 'Split' },
            { id: 'write', icon: PanelLeft, label: language === 'vi' ? 'Tập trung viết' : 'Focus write' },
            { id: 'read', icon: Eye, label: language === 'vi' ? 'Đọc toàn màn' : 'Full preview' },
          ] as const).map(opt => {
            const Icon = opt.icon
            const active = studioLayout === opt.id
            return <Button key={opt.id} type="button" size="sm" variant={active ? 'default' : 'ghost'} aria-pressed={active} className={`h-8 rounded-lg px-2.5 text-xs ${touch}`} onClick={() => setStudioLayout(opt.id)}>
              <Icon aria-hidden className="size-3.5" />{opt.label}
            </Button>
          })}
        </div>
      </div>

      <div className={`grid gap-6 ${studioLayout === 'split' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {studioLayout !== 'read' && <div className="flex min-w-0 flex-col gap-2">
          <MarkdownComposer language={language} label={t('contentField')} value={form.content} disabled={locked} onBusy={setUploading} onChange={next => set('content', next)} invalid={Boolean(errors.content)} describedBy={errors.content ? `${uid}-content-error` : undefined}
            upload={lesson ? async file => (await authorCourses.uploadLessonImage(course.id, lesson.id, file, crypto.randomUUID())).url : null} onUploaded={url => setTrusted(old => new Set(old).add(url))}
            extra={!readOnly && <Button type="button" size="sm" variant="outline" className={`rounded-lg border-primary-soft-border bg-primary-soft text-accent-text hover:bg-primary-soft/80 ${touch}`} disabled={locked} onClick={() => setAiOpen(true)}><Sparkles />{t('aiCompose')}</Button>} />
          {fieldError('content')}
          {(lesson?.imageIssues.length ?? 0) > 0 && <p className="rounded-lg border border-tone-amber-border bg-tone-amber-bg/50 px-3 py-2 text-xs text-tone-amber-fg">{t('imagesIssues', { n: lesson!.imageIssues.length })} — {t('imagesHelp')}</p>}
        </div>}
        {studioLayout !== 'write' && <section role="region" aria-label={showing ? t('published', { n: course.publishedVersion!.versionNumber }) : t('preview')} tabIndex={0} className={`flex min-w-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xs [scrollbar-width:thin] ${studioLayout === 'split' ? 'lg:max-h-[calc(46vh+9.5rem)]' : 'min-h-[46vh]'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[.05em] text-muted-foreground">
              <Eye aria-hidden className="size-3.5 text-accent-text" />
              {showing ? t('published', { n: course.publishedVersion!.versionNumber }) : (language === 'vi' ? 'Xem trước bài học' : 'Lesson preview')}
            </span>
            {inLive && <div role="group" aria-label={t('previewMode')} className="flex w-fit items-center gap-1 rounded-xl border border-border/70 bg-muted/60 p-1">
              {(['preview', 'published'] as const).map(mode => <Button key={mode} size="sm" variant={view === mode ? 'default' : 'ghost'} aria-pressed={view === mode} className={`h-8 rounded-lg ${touch}`} onClick={() => setView(mode)}>
                {mode === 'preview' ? t('preview') : t('published', { n: course.publishedVersion!.versionNumber })}
              </Button>)}
            </div>}
          </div>
          <h3 className="text-xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere]">{(showing ?? form).title.trim() || t('untitled')}</h3>
          {(showing ? showing.summary : form.summary)?.trim() && <p className="border-l-4 border-primary pl-3 text-muted-foreground [overflow-wrap:anywhere]">{showing ? showing.summary : form.summary}</p>}
          <MarkdownContent content={showing ? showing.content ?? '' : form.content} imageAllowed={allowed} imagePlaceholder={t('imagePlaceholder')} />
        </section>}
      </div>

      {!readOnly && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
        <span className="text-xs text-muted-foreground">
          {dirty ? (language === 'vi' ? 'Bạn có thay đổi chưa lưu trong bài học này.' : 'You have unsaved changes in this lesson.') : (language === 'vi' ? 'Bài học đã đồng bộ.' : 'Lesson is up to date.')}
        </span>
        <Button className={`rounded-full px-6 ${touch}`} disabled={locked} onClick={() => void save()}>{t('save')}</Button>
      </div>}
    </div>
    <CourseAiSheet language={language} open={aiOpen} courseId={course.id} lessonKey={lessonId ?? `new:${chapterId}`} title={form.title} summary={form.summary} onClose={() => setAiOpen(false)} onUse={useDraft} />
    <AlertDialog open={pendingDraft !== null} onOpenChange={open => { if (!open) setPendingDraft(null) }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t('replaceContent')}</AlertDialogTitle><AlertDialogDescription>{t('replaceContentText')}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>{t('cancel')}</AlertDialogCancel><AlertDialogAction onClick={() => pendingDraft && applyDraft(pendingDraft)}>{t('replace')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
}
