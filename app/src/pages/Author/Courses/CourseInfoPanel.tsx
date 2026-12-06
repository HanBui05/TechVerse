import { useEffect, useId, useRef, useState } from 'react'
import { cloudImage } from '@/lib/utils'
import type { MutableRefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Columns2, Eye, ImagePlus, Info, PanelLeft, Trash2, Wallet } from 'lucide-react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { TagPicker } from '../../../components/TagPicker'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { courseErrorText, courseText } from '../../../data/courseI18n'
import { authorCourses, authorShare, courseChangedFields, payoutAccount, priceValid, vnd } from '../../../services/courseService'
import { imageSources } from '../../../services/articleService'
import { fieldLabel } from '../AuthorBlogsPage'
import { MarkdownComposer } from './MarkdownComposer'
import type { ArticleOption } from '../../../types/articles'
import type { AuthorCourse, CourseFields, CourseLevel } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const LEVELS: CourseLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
const EMPTY: CourseFields = { title: '', summary: '', description: '', level: 'BEGINNER', topicId: '', tagIds: [], coverImageUrl: null, priceAmount: 0 }
const fieldsOf = (c: AuthorCourse): CourseFields => ({ title: c.title, summary: c.summary ?? '', description: c.description ?? '', level: c.level, topicId: c.topic.id, tagIds: c.tags.map(tag => tag.id), coverImageUrl: c.coverImageUrl, priceAmount: c.priceAmount })
type Key = 'title' | 'topicId' | 'priceAmount'

/** What the editor shell needs from the active panel: is it dirty, and can it save itself (used before leaving the item). */
export type Guard = { dirty: boolean; save: () => Promise<boolean> }

type Props = {
  language: Language; course: AuthorCourse | null; options: { topics: ArticleOption[]; tags: ArticleOption[] }; readOnly: boolean; busy: boolean
  /** Existing course: PATCH the diff. New course: create with the whole form. Resolves false on failure (the shell shows the error). */
  onSave: (fields: Partial<CourseFields>) => Promise<boolean>; guard: MutableRefObject<Guard | null>; error?: string; onUploading: (uploading: boolean) => void
  /** Bumped by the shell when the server answers COURSE_PAYOUT_ACCOUNT_REQUIRED: opens the payout dialog. */
  payoutPrompt?: number
}

export function CourseInfoPanel({ language, course, options, readOnly, busy, onSave, guard, error, onUploading, payoutPrompt = 0 }: Props) {
  const t = courseText(language)
  const uid = useId()
  const [form, setForm] = useState<CourseFields>(course ? fieldsOf(course) : EMPTY)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [trusted, setTrusted] = useState<Set<string>>(() => new Set(course ? [...imageSources(course.description ?? ''), ...(course.coverImageUrl ? [course.coverImageUrl] : [])].filter(url => !course.imageIssues.some(i => i.source === url)) : []))
  const [message, setMessage] = useState('')
  const [free, setFree] = useState(!course || course.priceAmount === 0)
  const [priceText, setPriceText] = useState(course && course.priceAmount > 0 ? String(course.priceAmount) : '')
  const cover = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  // null = unknown (still loading or the read failed): never block, the server still refuses.
  const [hasAccount, setHasAccount] = useState<boolean | null>(null)
  const [askAccount, setAskAccount] = useState(false)
  const seenPrompt = useRef(payoutPrompt)
  useEffect(() => {
    if (readOnly) return
    let live = true
    payoutAccount.get().then(v => { if (live) setHasAccount(v.account !== null) }, () => {})
    return () => { live = false }
  }, [readOnly])
  useEffect(() => {
    if (payoutPrompt === seenPrompt.current) return
    seenPrompt.current = payoutPrompt; setHasAccount(false); setAskAccount(true)
  }, [payoutPrompt])
  const [uploading, setUploadingState] = useState(false)
  const [descLayout, setDescLayout] = useState<'split' | 'write' | 'read'>('split')
  const setUploading = (next: boolean) => { setUploadingState(next); onUploading(next) }
  const locked = readOnly || busy || uploading
  const diff = courseChangedFields(form, course)
  const dirty = Object.keys(diff).length > 0 && (course !== null || JSON.stringify(form) !== JSON.stringify(EMPTY))
  const set = <K extends keyof CourseFields>(key: K, value: CourseFields[K]) => { setForm(old => ({ ...old, [key]: value })); setErrors(old => ({ ...old, [key]: undefined })) }

  const save = async () => {
    if (uploading) return false
    const next: Partial<Record<Key, string>> = {}
    if (!form.title.trim()) next.title = t('titleRequired')
    if (!form.topicId) next.topicId = t('topicRequired')
    if (!free && (form.priceAmount === 0 || !priceValid(form.priceAmount))) next.priceAmount = t('priceInvalid')
    setErrors(next)
    if (Object.keys(next).length) return false
    if (course && !dirty) return true
    return onSave(course ? diff : form)
  }
  useEffect(() => { guard.current = { dirty: dirty && !readOnly, save } })

  const uploadCover = async (file: File) => {
    if (!course) return
    setMessage('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setMessage(t('fileType')); return }
    if (file.size > 5 * 1024 * 1024) { setMessage(t('tooLarge')); return }
    setUploading(true)
    try { const { url } = await authorCourses.uploadCourseImage(course.id, file, crypto.randomUUID()); setTrusted(old => new Set(old).add(url)); set('coverImageUrl', url) }
    catch (e) { setMessage(courseErrorText(e, language, t('loadError'))) }
    finally { setUploading(false) }
  }
  // Keep what was typed: "10000.5" must be refused, not turned into 100005 (NaN fails priceValid).
  const setPrice = (text: string) => { const raw = text.trim(); setPriceText(raw); set('priceAmount', raw === '' ? 0 : /^\d{1,9}$/.test(raw) ? Number(raw) : Number.NaN) }
  const toggleFree = (on: boolean) => {
    if (!on && hasAccount === false) { setAskAccount(true); return }
    setFree(on); if (on) { setPriceText(''); set('priceAmount', 0) }
  }
  // A course that was ever published cannot switch between free and paid (server: COURSE_PRICE_TYPE_LOCKED).
  const typeLocked = course?.publishedVersion != null
  const share = course && !free && form.priceAmount > 0 && priceValid(form.priceAmount) ? authorShare(form.priceAmount, course.commissionRateBps) : null
  const allowed = (src: string) => trusted.has(src) && src.startsWith('https://res.cloudinary.com/')
  const topics = course && !options.topics.some(o => o.id === course.topic.id) ? [course.topic, ...options.topics] : options.topics
  const tags = [...options.tags, ...(course?.tags.filter(tag => !options.tags.some(o => o.id === tag.id)) ?? [])]
  const describe = (key: Key) => errors[key] ? { 'aria-invalid': true, 'aria-describedby': `${uid}-${key}-error` } : {}
  const fieldError = (key: Key) => errors[key] && <p id={`${uid}-${key}-error`} className="text-xs text-danger">{errors[key]}</p>
  const preview = <section role="region" aria-label={t('preview')} tabIndex={0} className={`flex min-w-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xs [scrollbar-width:thin] ${descLayout === 'split' ? 'lg:max-h-[calc(46vh+9.5rem)]' : 'min-h-[46vh]'}`}>
    <span className="inline-flex items-center gap-1.5 border-b border-border/70 pb-3 text-xs font-semibold uppercase tracking-[.05em] text-muted-foreground">
      <Eye aria-hidden className="size-3.5 text-accent-text" />
      {language === 'vi' ? 'Xem trước trang khóa học' : 'Course page preview'}
    </span>
    {form.coverImageUrl && allowed(form.coverImageUrl) && <img src={cloudImage(form.coverImageUrl, 1280)} alt="" className="aspect-video w-full rounded-xl border border-border object-cover" />}
    <h2 className="text-2xl leading-tight font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere]">{form.title.trim() || t('untitled')}</h2>
    {form.summary.trim() && <p className="border-l-4 border-primary pl-4 text-muted-foreground [overflow-wrap:anywhere]">{form.summary}</p>}
    <MarkdownContent content={form.description} imageAllowed={allowed} imagePlaceholder={t('imagePlaceholder')} />
  </section>

  return <div className="flex flex-col gap-5">
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
            <BookOpen aria-hidden className="size-4" />
          </span>
          <div className="flex flex-col">
            <h2 className="text-base font-bold text-foreground">{t('courseInfo')}</h2>
            <span className="text-xs text-muted-foreground">{course ? (language === 'vi' ? 'Thông tin tổng quan, học phí, ảnh bìa và thẻ khóa học' : 'Overview, pricing, cover image & tags') : (language === 'vi' ? 'Điền thông tin cốt lõi để tạo khung khóa học' : 'Fill in core details to create your course workspace')}</span>
          </div>
        </div>
        {dirty && !readOnly && <span className="inline-flex items-center gap-1.5 rounded-full border border-tone-amber-border bg-tone-amber-bg px-2.5 py-0.5 text-xs font-semibold text-tone-amber-fg">
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {language === 'vi' ? 'Chưa lưu' : 'Unsaved'}
        </span>}
      </div>
      <div className="flex flex-col gap-6 p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${uid}-title`} className={fieldLabel}>{t('titleField')} *</Label>
              <span className="text-xs tabular-nums text-muted-foreground">{form.title.length}/255</span>
            </div>
            <Input id={`${uid}-title`} value={form.title} maxLength={255} readOnly={locked}
              placeholder={language === 'vi' ? 'Ví dụ: Spring Boot Thực Chiến — Xây Dựng REST API Chuyên Nghiệp' : 'e.g. Practical Spring Boot — Building Production REST APIs'}
              className={`h-10 rounded-xl bg-background font-medium ${touch}`} onChange={e => set('title', e.target.value)} {...describe('title')} />
            {fieldError('title')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${uid}-topic`} className={fieldLabel}>{t('topic')} *</Label>
            <NativeSelect id={`${uid}-topic`} value={form.topicId} disabled={locked} className={`h-10 rounded-xl bg-background ${touch}`} onChange={e => set('topicId', e.target.value)} {...describe('topicId')}>
              <NativeSelectOption value="">{t('chooseTopic')}</NativeSelectOption>
              {topics.map(o => <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>)}
            </NativeSelect>
            {fieldError('topicId')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${uid}-level`} className={fieldLabel}>{t('level')}</Label>
            <NativeSelect id={`${uid}-level`} value={form.level} disabled={locked} className={`h-10 rounded-xl bg-background ${touch}`} onChange={e => set('level', e.target.value as CourseLevel)}>
              {LEVELS.map(level => <NativeSelectOption key={level} value={level}>{t(level)}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.05em] text-foreground">
              <Wallet aria-hidden className="size-3.5 text-accent-text" />
              {language === 'vi' ? 'Học phí & Doanh thu' : 'Pricing & Revenue'}
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${free ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg' : 'border-primary-soft-border bg-primary-soft text-accent-text'}`}>
              {free ? (language === 'vi' ? 'Miễn phí' : 'Free') : (language === 'vi' ? 'Trả phí' : 'Paid')}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${uid}-price`} className={fieldLabel}>{t('price')}</Label>
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative">
                <Input id={`${uid}-price`} inputMode="numeric" autoComplete="off" maxLength={12} value={priceText} disabled={locked || free}
                  placeholder={free ? '0' : '299000'}
                  className={`h-10 w-52 rounded-xl bg-background pr-12 tabular-nums ${touch}`} onChange={e => setPrice(e.target.value)} {...describe('priceAmount')} />
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground">VND</span>
              </div>
              <span className="inline-flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2">
                <Checkbox id={`${uid}-free`} checked={free} disabled={locked || typeLocked} onCheckedChange={checked => toggleFree(checked === true)} />
                <Label htmlFor={`${uid}-free`} className="cursor-pointer text-sm font-medium">{t('priceFree')}</Label>
              </span>
            </div>
            {fieldError('priceAmount')}
            <p className="text-xs text-muted-foreground"><span aria-hidden>ⓘ </span>{t('priceHelp')}</p>
            {typeLocked && <p className="text-xs font-medium text-tone-amber-fg"><span aria-hidden>ⓘ </span>{t('priceLocked')}</p>}
            {share && course && <p className="w-fit rounded-xl border border-primary-soft-border bg-primary-soft/60 px-3.5 py-2 text-sm font-semibold text-accent-text">{t('share', { rate: course.commissionRateBps / 100, amount: vnd(share.author, language) })}</p>}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-12">
          <div className={`flex flex-col gap-1.5 ${course ? 'md:col-span-7' : 'md:col-span-12'}`}>
            <div className="flex justify-between gap-2"><Label htmlFor={`${uid}-summary`} className={fieldLabel}>{t('summary')}</Label><span className="text-xs tabular-nums text-muted-foreground">{form.summary.length}/500</span></div>
            <Textarea id={`${uid}-summary`} rows={3} maxLength={500} readOnly={locked}
              placeholder={language === 'vi' ? 'Giới thiệu ngắn gọn mục tiêu và kiến thức học viên sẽ đạt được sau khóa học...' : 'Briefly summarize what learners will build and master in this course...'}
              className="max-h-36 overflow-y-auto rounded-xl bg-background text-sm" value={form.summary} onChange={e => set('summary', e.target.value)} />
          </div>
          {course && <div className="flex flex-col gap-1.5 md:col-span-5">
            <span className={fieldLabel}>{t('cover')}</span>
            <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3.5">
              {form.coverImageUrl && allowed(form.coverImageUrl)
                ? <img src={cloudImage(form.coverImageUrl, 1280)} alt="" className="aspect-video w-full rounded-lg border border-border object-cover" />
                : <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-lg border border-border/60 bg-background/70 px-3 text-center">
                    <ImagePlus aria-hidden className="size-5 text-muted-foreground/70" />
                    <span className="text-xs font-medium text-muted-foreground">{language === 'vi' ? 'Tỉ lệ gợi ý 16:9 · JPG/PNG/WebP' : '16:9 recommended · JPG/PNG/WebP'}</span>
                    <span className="text-[11px] text-muted-foreground/80">{language === 'vi' ? 'Tối đa 5 MB' : 'Max 5 MB'}</span>
                  </div>}
              <div className="flex flex-wrap items-center gap-2">
                <input ref={cover} type="file" className="sr-only" tabIndex={-1} aria-label={t('coverFile')} accept="image/jpeg,image/png,image/webp" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void uploadCover(file) }} />
                <Button type="button" size="sm" variant="outline" className={`rounded-lg bg-card ${touch}`} disabled={locked} onClick={() => cover.current?.click()}><ImagePlus />{t('uploadCover')}</Button>
                {form.coverImageUrl && <Button type="button" size="sm" variant="ghost" className={`rounded-lg text-danger hover:bg-tone-rose-bg/50 hover:text-danger ${touch}`} disabled={locked} onClick={() => set('coverImageUrl', null)}><Trash2 />{t('removeCover')}</Button>}
              </div>
            </div>
            {message && <p role="alert" className="text-sm text-danger">{message}</p>}
          </div>}
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/15 p-3.5 sm:p-4">
          <TagPicker language={language} options={tags} selected={form.tagIds} disabled={locked} onChange={ids => set('tagIds', ids)} />
        </div>

        {!course && <p className="flex items-start gap-2 rounded-xl border border-primary-soft-border bg-primary-soft/50 px-3.5 py-2.5 text-sm text-foreground/90">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-text" />
          <span>{t('createHint')}</span>
        </p>}
        {error && <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <span className="text-xs text-muted-foreground">
            {dirty ? (language === 'vi' ? 'Bạn có thay đổi chưa lưu ở thông tin hoặc mô tả khóa học.' : 'You have unsaved changes to course info or description.') : (language === 'vi' ? 'Mọi thay đổi được lưu đồng bộ khi nhấn nút bên phải.' : 'Changes are saved together using the button on the right.')}
          </span>
          {!readOnly && <Button className={`rounded-full px-6 ${touch}`} disabled={busy || uploading} onClick={() => void save()}>{course ? t('save') : t('create')}</Button>}
        </div>
      </div>
    </Card>

    {course && <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-foreground">{t('description')}</span>
          <span className="text-xs text-muted-foreground">{language === 'vi' ? 'Giới thiệu chi tiết lộ trình, yêu cầu đầu vào và dự án thực hành' : 'Detail curriculum highlights, prerequisites & hands-on projects'}</span>
        </div>
        <div role="group" aria-label={language === 'vi' ? 'Bố cục mô tả khóa học' : 'Description layout'} className="hidden items-center gap-1 rounded-xl border border-border/80 bg-muted/50 p-1 lg:flex">
          {([
            { id: 'split', icon: Columns2, label: language === 'vi' ? 'Chia đôi' : 'Split' },
            { id: 'write', icon: PanelLeft, label: language === 'vi' ? 'Tập trung viết' : 'Focus write' },
            { id: 'read', icon: Eye, label: language === 'vi' ? 'Đọc toàn màn' : 'Full preview' },
          ] as const).map(opt => {
            const Icon = opt.icon
            const active = descLayout === opt.id
            return <Button key={opt.id} type="button" size="sm" variant={active ? 'default' : 'ghost'} aria-pressed={active} className={`h-8 rounded-lg px-2.5 text-xs ${touch}`} onClick={() => setDescLayout(opt.id)}>
              <Icon aria-hidden className="size-3.5" />{opt.label}
            </Button>
          })}
        </div>
      </div>
      <div className={`grid gap-6 ${descLayout === 'split' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {descLayout !== 'read' && <div className="flex min-w-0 flex-col gap-2">
          <MarkdownComposer language={language} label={t('description')} value={form.description} disabled={locked} onBusy={setUploading} onChange={next => set('description', next)}
            upload={async file => (await authorCourses.uploadCourseImage(course.id, file, crypto.randomUUID())).url} onUploaded={url => setTrusted(old => new Set(old).add(url))} />
        </div>}
        {descLayout !== 'write' && preview}
      </div>
    </div>}
    <AlertDialog open={askAccount} onOpenChange={setAskAccount}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('payoutTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('payoutBody')}</AlertDialogDescription>
          {dirty && <p className="text-sm font-medium text-tone-amber-fg">{t('payoutUnsaved')}</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={touch} onClick={() => toggleFree(true)}>{t('payoutKeepFree')}</AlertDialogCancel>
          {/* Leaving drops the form on purpose (the dialog says so): no save-before-leave round. */}
          <AlertDialogAction className={touch} onClick={() => { guard.current = null; navigate('/author/revenue#payout-account') }}>{t('payoutAdd')} →</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
}
