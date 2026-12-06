import { useCallback, useContext, useEffect, useRef, useState, type RefObject } from 'react'
import { Link, UNSAFE_DataRouterContext, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, Check, CheckCircle2, ChevronDown, ChevronUp, CircleCheck, Code2, Eye, Info, Layers, Lightbulb, ListChecks, Plus, RefreshCw, Save, Send, Sparkles, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useIsMobile } from '@/hooks/use-mobile'
import { MarkdownContent } from '../../../components/MarkdownContent'
import { fieldLabel } from '../AuthorBlogsPage'
import { MarkdownToolbar } from '../MarkdownToolbar'
import { exerciseTone } from './AuthorExercisesPage'
import { difficultyLabel, exerciseErrorText, exerciseText, isExerciseConflict, statusLabel, typeLabel } from '../../../data/exerciseI18n'
import { aiAssist } from '../../../services/aiAssistService'
import { MAX_QUESTIONS, MIN_TO_SUBMIT, authorExercises, emptyQuestion, exerciseActions, fenced, infoErrors, questionBody, questionErrors } from '../../../services/exerciseService'
import type { AiQuota } from '../../../types/aiAssist'
import type { ArticleOption } from '../../../types/articles'
import type { ExerciseDifficulty, ExerciseInfo, ExerciseQuestion, ExerciseSet, ExerciseType } from '../../../types/exercises'
import type { Language } from '../../../types/preferences'
import { BackToTopButton, scrollLabels } from '../../../components/BackToTopButton'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const DIFFICULTIES: ExerciseDifficulty[] = ['EASY', 'MEDIUM', 'HARD']
const TYPES: ExerciseType[] = ['MULTIPLE_CHOICE', 'FLASHCARD']
const NEW_INFO: ExerciseInfo = { title: '', description: '', topicId: '', difficulty: 'MEDIUM', type: 'MULTIPLE_CHOICE' }
type T = ReturnType<typeof exerciseText>
type Load = 'loading' | 'ready' | 'notFound' | 'error'

const infoOf = (s: ExerciseSet): ExerciseInfo => ({ title: s.title, description: s.description, topicId: s.topic.id, difficulty: s.difficulty, type: s.type })
const questionsOf = (s: ExerciseSet): ExerciseQuestion[] => (s.questions ?? []).map(({ id: _id, position: _position, ...q }) => q)
const sigOf = (info: ExerciseInfo, questions: ExerciseQuestion[]) => ({ info: JSON.stringify(info), questions: JSON.stringify(questions.map(questionBody)) })
const plain = (q: ExerciseQuestion) => (q.front ?? q.content ?? '').replace(/\s+/g, ' ').trim()
const quotaOfError = (e: unknown) => (e as { quota?: AiQuota | null }).quota ?? null

/** Blocks in-app navigation to another route while there are unsaved edits; needs a data router (see main.tsx). */
function LeaveGuard({ dirty, language }: { dirty: () => boolean; language: Language }) {
  const t = exerciseText(language)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty() && currentLocation.pathname !== nextLocation.pathname)
  return <AlertDialog open={blocker.state === 'blocked'}>
    <AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{t('leave')}</AlertDialogTitle></AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel className={touch} onClick={() => blocker.reset?.()}>{t('stay')}</AlertDialogCancel>
        <AlertDialogAction className={touch} onClick={() => blocker.proceed?.()}>{t('leaveNow')}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const Problem = ({ id, text }: { id: string; text?: string }) => text ? <p id={id} role="alert" className="text-xs text-danger">{text}</p> : null

/** One question (quiz) or card (flashcard) in a dialog; “Xong” only updates the list being edited, it never calls the API. */
function QuestionDialog({ language, type, number, initial, onDone, onClose }: { language: Language; type: ExerciseType; number: number; initial: ExerciseQuestion; onDone: (q: ExerciseQuestion) => void; onClose: () => void }) {
  const t = exerciseText(language)
  const [q, setQ] = useState(initial)
  const [tried, setTried] = useState(false)
  const [tab, setTab] = useState<'edit' | 'preview'>('edit')
  const contentRef = useRef<HTMLTextAreaElement>(null)
  const frontRef = useRef<HTMLTextAreaElement>(null)
  const backRef = useRef<HTMLTextAreaElement>(null)
  const card = type === 'FLASHCARD'
  const errors = tried ? questionErrors(q) : {}
  const say = (key: string) => errors[key] ? t(errors[key]) : undefined
  const patch = (next: Partial<ExerciseQuestion>) => setQ(old => ({ ...old, ...next }))
  const options = q.options ?? []
  const setOption = (i: number, value: string) => patch({ options: options.map((o, j) => j === i ? value : o) })
  const text = (key: 'content' | 'explanation' | 'front' | 'back', label: string, optional = false, toolbarRef?: RefObject<HTMLTextAreaElement | null>) => <div className="flex flex-col gap-1.5">
    <Label htmlFor={`q-${key}`} className={fieldLabel}>{label}{optional ? ` (${t('optional')})` : ' *'}</Label>
    {toolbarRef && <MarkdownToolbar language={language} textareaRef={toolbarRef} value={q[key] ?? ''} onChange={next => patch({ [key]: next })} />}
    <Textarea id={`q-${key}`} ref={toolbarRef} rows={key === 'explanation' ? 3 : 4} className="rounded-xl bg-background text-sm leading-relaxed" value={q[key] ?? ''} aria-invalid={Boolean(errors[key])} aria-describedby={`q-${key}-error`} onChange={e => patch({ [key]: e.target.value })} />
    <Problem id={`q-${key}-error`} text={say(key)} />
  </div>
  const done = () => { setTried(true); if (!Object.keys(questionErrors(q)).length) onDone(q); else setTab('edit') }

  return <Dialog open onOpenChange={open => { if (!open) onClose() }}>
    <DialogContent className="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-3xl">
      <DialogHeader className="tv-hero-wash border-b border-border px-6 py-4 pr-14 text-left">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">{t(card ? 'card' : 'question', { n: number })}</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-muted-foreground">{t('questionDialog')}</DialogDescription>
          </div>
          <div role="group" aria-label={language === 'vi' ? 'Chế độ xem trong hộp thoại' : 'Dialog mode'} className="flex items-center gap-1 rounded-xl border border-border/80 bg-card/85 p-1">
            <Button type="button" size="sm" variant={tab === 'edit' ? 'default' : 'ghost'} className={`h-7 rounded-lg px-3 text-xs ${touch}`} onClick={() => setTab('edit')}>{language === 'vi' ? 'Soạn thảo' : 'Edit'}</Button>
            <Button type="button" size="sm" variant={tab === 'preview' ? 'default' : 'ghost'} className={`h-7 rounded-lg px-3 text-xs ${touch}`} onClick={() => setTab('preview')}><Eye className="size-3.5" />{language === 'vi' ? 'Xem thử' : 'Preview'}</Button>
          </div>
        </div>
      </DialogHeader>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 [scrollbar-width:thin]">
        {Object.keys(errors).length > 0 && <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">{t(card ? 'cardInvalid' : 'questionInvalid', { n: number })}</p>}
        {tab === 'preview' ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-background/60 p-5">
            {card ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
                  <span className={fieldLabel}>{t('faceFront')}</span>
                  <MarkdownContent content={q.front?.trim() || '—'} language={language} />
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-tone-green-border/70 bg-tone-green-bg/20 p-4">
                  <span className={fieldLabel}>{t('faceBack')}</span>
                  <MarkdownContent content={q.back?.trim() || '—'} language={language} />
                </div>
              </div>
            ) : (
              <>
                <MarkdownContent content={q.content?.trim() || '—'} language={language} />
                {q.codeSnippet && <MarkdownContent content={fenced(q.codeSnippet, q.codeLanguage)} language={language} />}
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
                  {options.map((o, j) => <li key={j} className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${q.correctIndex === j ? 'border-tone-green-border bg-tone-green-bg font-semibold text-tone-green-fg' : 'border-border bg-card'}`}>
                    <span className="font-bold">{String.fromCharCode(65 + j)}.</span>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o || '—'}</span>
                    {q.correctIndex === j && <span className="inline-flex items-center gap-1 text-xs font-bold"><CircleCheck aria-hidden className="size-3.5" />{t('showAnswer')}</span>}
                  </li>)}
                </ul>
              </>
            )}
            {q.explanation?.trim() && <div className="rounded-xl border border-border/80 bg-muted/35 p-4 text-sm">
              <span className={`${fieldLabel} mb-1.5 inline-flex items-center gap-1.5`}><Lightbulb aria-hidden className="size-3.5 text-accent-text" />{t('explanation')}</span>
              <MarkdownContent content={q.explanation} language={language} />
            </div>}
          </div>
        ) : card ? (
          <>{text('front', t('faceFront'), false, frontRef)}{text('back', t('faceBack'), false, backRef)}{text('explanation', t('explanation'), true)}</>
        ) : (
          <>
            {text('content', t('content'), false, contentRef)}
            <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/20 p-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-foreground">
                <input type="checkbox" className="size-4 accent-primary" checked={q.codeSnippet !== null} onChange={e => patch({ codeSnippet: e.target.checked ? '' : null, codeLanguage: e.target.checked ? q.codeLanguage : null })} />
                <Code2 aria-hidden className="size-4 text-accent-text" />
                {t('addCode')}
              </label>
              {q.codeSnippet !== null && <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="q-language" className={fieldLabel}>{t('codeLanguage')}</Label>
                  <Input id="q-language" placeholder="java, sql, typescript, python..." className="h-9 rounded-lg bg-background" value={q.codeLanguage ?? ''} aria-invalid={Boolean(errors.codeLanguage)} aria-describedby="q-language-error" onChange={e => patch({ codeLanguage: e.target.value })} />
                  <Problem id="q-language-error" text={say('codeLanguage')} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="q-code" className={fieldLabel}>{t('codeSnippet')}</Label>
                  <Textarea id="q-code" rows={5} className="rounded-xl bg-background font-mono text-sm" value={q.codeSnippet} aria-invalid={Boolean(errors.codeSnippet)} onChange={e => patch({ codeSnippet: e.target.value })} />
                  <Problem id="q-code-error" text={say('codeSnippet')} />
                </div>
              </div>}
            </div>
            <fieldset className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className={fieldLabel}>{t('options')} *</legend>
                <span className="text-xs text-muted-foreground">{language === 'vi' ? 'Chọn nút tròn bên trái để đánh dấu đáp án đúng' : 'Pick the radio on the left to mark the correct answer'}</span>
              </div>
              {options.map((option, i) => {
                const isCorrect = q.correctIndex === i
                return <div key={i} className="flex flex-col gap-1">
                  <div className={`flex items-center gap-2.5 rounded-xl border p-2 transition-colors ${isCorrect ? 'border-tone-green-border bg-tone-green-bg/35' : 'border-border bg-muted/15'}`}>
                    <input type="radio" name="correct" className={`ml-1 size-4 shrink-0 cursor-pointer accent-primary ${touch}`} aria-label={`${t('correct')}: ${t('option', { n: i + 1 })}`} checked={isCorrect} onChange={() => patch({ correctIndex: i })} />
                    <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${isCorrect ? 'bg-tone-green-bg text-tone-green-fg ring-1 ring-tone-green-border' : 'bg-muted text-muted-foreground'}`}>{String.fromCharCode(65 + i)}</span>
                    <Input aria-label={t('option', { n: i + 1 })} className="h-9 rounded-lg bg-background" value={option} aria-invalid={Boolean(errors[`option-${i}`])} onChange={e => setOption(i, e.target.value)} />
                    {isCorrect && <span aria-hidden className="hidden shrink-0 items-center gap-1 rounded-full border border-tone-green-border bg-tone-green-bg px-2 py-0.5 text-[11px] font-bold text-tone-green-fg sm:inline-flex"><Check className="size-3" />{language === 'vi' ? 'Đúng' : 'Right'}</span>}
                    <Button type="button" variant="ghost" size="icon" className={`size-8 shrink-0 rounded-lg text-muted-foreground hover:text-danger ${touch}`} disabled={options.length <= 2} aria-label={t('removeOption', { n: i + 1 })}
                      onClick={() => patch({ options: options.filter((_, j) => j !== i), correctIndex: q.correctIndex === null || q.correctIndex === i ? null : q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex })}><Trash2 className="size-4" /></Button>
                  </div>
                  <Problem id={`q-option-${i}-error`} text={say(`option-${i}`)} />
                </div>
              })}
              <Problem id="q-options-error" text={say('options') ?? say('correct')} />
              <Button type="button" variant="outline" size="sm" className={`self-start rounded-full ${touch}`} disabled={options.length >= 6} onClick={() => patch({ options: [...options, ''] })}><Plus />{t('addOption')}</Button>
            </fieldset>
            {text('explanation', t('explanation'))}
          </>
        )}
      </div>
      <DialogFooter className="border-t border-border bg-muted/20 px-6 py-4">
        <Button type="button" variant="outline" className={`rounded-full ${touch}`} onClick={onClose}>{t('cancel')}</Button>
        <Button type="button" className={`rounded-full px-6 ${touch}`} onClick={done}>{t('finish')}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}

/** The preview shows the author what a learner sees, plus the answer, from the list being edited (nothing is sent). */
function PreviewDialog({ language, questions, onClose }: { language: Language; questions: ExerciseQuestion[]; onClose: () => void }) {
  const t = exerciseText(language)
  return <Dialog open onOpenChange={open => { if (!open) onClose() }}>
    <DialogContent className="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-2xl">
      <DialogHeader className="tv-hero-wash border-b border-border px-6 py-5 pr-14 text-left">
        <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">{t('preview')}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">{t('showAnswer')}</DialogDescription>
      </DialogHeader>
      <div className="flex-1 overflow-y-auto px-6 py-5 [scrollbar-width:thin]">
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {questions.map((q, i) => <li key={i} className="flex flex-col gap-2.5 rounded-xl border border-border bg-background/50 p-4">
            <span className={fieldLabel}>{t(q.front !== null ? 'card' : 'question', { n: i + 1 })}</span>
            <MarkdownContent content={q.front ?? q.content ?? ''} language={language} />
            {q.codeSnippet && <MarkdownContent content={`\`\`\`${q.codeLanguage ?? ''}\n${q.codeSnippet}\n\`\`\``} language={language} />}
            {q.front !== null ? <MarkdownContent content={q.back ?? ''} language={language} />
              : <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">{(q.options ?? []).map((o, j) => <li key={j} className={q.correctIndex === j ? 'rounded-lg border border-tone-green-border bg-tone-green-bg px-3 py-1.5 font-semibold text-tone-green-fg' : 'px-3 py-1'}>{q.correctIndex === j && <span aria-hidden>✓ </span>}{o}{q.correctIndex === j && <span> ({t('showAnswer')})</span>}</li>)}</ul>}
            {q.explanation && <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm text-muted-foreground"><MarkdownContent content={q.explanation} language={language} /></div>}
          </li>)}
        </ol>
      </div>
      <DialogFooter className="border-t border-border bg-muted/20 px-6 py-4"><Button className={`rounded-full ${touch}`} onClick={onClose}>{t('close')}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

type AiPanelProps = { language: Language; setId: string; ensureSaved: () => Promise<boolean>; version: () => number; onVersion: (version: number) => void; onBusy: (count: number | null) => void; onResult: (questions: ExerciseQuestion[]) => void; onConflict: () => void }
type Suggestion = { q: ExerciseQuestion; on: boolean }

/** “Tạo câu hỏi bằng AI” form: it only asks. Suggestions are never saved by the server; they show in `AiResults` and join the list being edited through “Thêm câu đã chọn”. */
function AiPanel({ language, setId, ensureSaved, version, onVersion, onBusy, onResult, onConflict }: AiPanelProps) {
  const t = exerciseText(language)
  const [form, setForm] = useState({ instruction: '', sourceText: '', count: 5 })
  const [quota, setQuota] = useState<AiQuota | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  useEffect(() => { void aiAssist.quota().then(q => setQuota(q.exercise ?? null), () => {}) }, [])
  const problems = {
    instruction: form.instruction.length > 500 ? t('instructionLength') : '',
    sourceText: form.sourceText.length > 8000 ? t('sourceLength') : '',
    count: form.count < 1 || form.count > 10 ? t('countRange') : '',
  }
  const out = quota !== null && quota.remaining <= 0
  const generate = async () => {
    if (busy || out || Object.values(problems).some(Boolean)) return
    setBusy(true); setError(''); setInfo('')
    try {
      if (!await ensureSaved()) return
      onBusy(form.count)
      const { suggestions: result, quota: next } = await authorExercises.suggest(setId, { version: version(), ...form })
      onVersion(result.version)
      if (next) setQuota(next)
      onResult(result.questions)
      setInfo(t('aiResult', { n: result.questions.length, count: result.requested }))
    } catch (e) {
      if (quotaOfError(e)) setQuota(quotaOfError(e))
      if (isExerciseConflict(e)) onConflict()
      else setError(exerciseErrorText(e, language, t('loadError')))
    } finally { setBusy(false); onBusy(null) }
  }
  const field = (key: 'instruction' | 'sourceText', label: string, rows: number, max: number) => <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={`ai-${key}`} className={fieldLabel}>{label}</Label>
      <span className="text-[11px] tabular-nums text-muted-foreground">{form[key].length}/{max.toLocaleString('vi-VN')}</span>
    </div>
    <Textarea id={`ai-${key}`} rows={rows} className="rounded-xl bg-background text-sm" disabled={busy} value={form[key]} aria-invalid={Boolean(problems[key])} onChange={e => setForm({ ...form, [key]: e.target.value })} />
    <Problem id={`ai-${key}-error`} text={problems[key]} />
  </div>

  return <div className="flex flex-col gap-4" aria-busy={busy}>
    <p className="flex items-start gap-2 rounded-xl border border-primary-soft-border bg-primary-soft/50 p-3 text-xs text-foreground/85"><Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-accent-text" />{t('aiHint')}</p>
    {field('instruction', t('instruction'), 2, 500)}
    {field('sourceText', t('source'), 5, 8000)}
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ai-count" className={fieldLabel}>{t('count')}</Label>
      <NativeSelect id="ai-count" className={`h-10 rounded-xl bg-background ${touch}`} disabled={busy} value={form.count} onChange={e => setForm({ ...form, count: Number(e.target.value) })}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
      </NativeSelect>
      <Problem id="ai-count-error" text={problems.count} />
    </div>
    {quota && <p className="w-fit rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums">{out ? t('quotaOut') : t('quotaLeft', { remaining: quota.remaining, limit: quota.limit ?? '∞' })}</p>}
    <Button type="button" className={`rounded-full ${touch}`} disabled={busy || out} onClick={() => void generate()}><Sparkles className={busy ? 'motion-safe:animate-pulse' : undefined} />{busy ? t('generating') : t('generate')}</Button>
    {error && <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3.5 py-2.5 text-sm text-danger">{error}</p>}
    {info && <p role="status" className="text-sm text-muted-foreground">{info}</p>}
  </div>
}

/** Full-width card in the main column: a shimmering placeholder while the model works, then every suggestion in full to read before adding. */
function AiResults({ language, type, total, saving, count, suggestions, onChange, onAdd }: { language: Language; type: ExerciseType; total: number; saving: boolean; count: number | null; suggestions: Suggestion[]; onChange: (next: Suggestion[]) => void; onAdd: (questions: ExerciseQuestion[]) => void }) {
  const t = exerciseText(language)
  const [editing, setEditing] = useState<number | null>(null)
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const selected = suggestions.filter(s => s.on)
  // Follow the AI work: bring the progress card, then each new batch of suggestions, into view.
  const box = useRef<HTMLDivElement>(null)
  const seen = useRef(0)
  const shown = count !== null ? -1 : suggestions.length
  useEffect(() => {
    if (shown === -1 || shown > seen.current) box.current?.scrollIntoView?.({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    seen.current = Math.max(shown, 0)
  }, [shown])
  const add = () => {
    if (total + selected.length > MAX_QUESTIONS) { setProblem(t('tooMany')); return }
    onAdd(selected.map(s => s.q)); onChange(suggestions.filter(s => !s.on)); setProblem(''); setNote(t('added', { n: selected.length }))
  }
  if (count !== null) return <div ref={box} className="scroll-mt-40"><Card role="status" aria-live="polite" className="gap-5 rounded-2xl border-primary/40 bg-card p-6 shadow-2xs">
    <div className="flex items-center gap-3">
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full border border-primary-soft-border bg-primary-soft text-accent-text">
        <span aria-hidden className="absolute inset-0 rounded-full bg-primary-soft motion-safe:animate-ping" /><Sparkles aria-hidden className="relative size-5 motion-safe:animate-pulse" />
      </span>
      <div className="flex flex-col gap-0.5"><h2 className="text-base font-bold text-foreground">{t('aiWorking', { count })}</h2><p className="text-sm text-muted-foreground">{t('aiWorkingHint')}</p></div>
    </div>
    <div aria-hidden className="flex flex-col gap-3">{Array.from({ length: Math.min(count, 3) }, (_, i) => <div key={i} className="flex flex-col gap-2 rounded-xl border border-border p-4" style={{ animationDelay: `${i * 150}ms` }}>
      <Skeleton className="h-4 w-1/4" style={{ animationDelay: `${i * 150}ms` }} /><Skeleton className="h-4 w-4/5" style={{ animationDelay: `${i * 150}ms` }} /><Skeleton className="h-4 w-3/5" style={{ animationDelay: `${i * 150}ms` }} /></div>)}</div>
  </Card></div>
  if (!suggestions.length && !note) return null
  return <div ref={box} className="scroll-mt-40"><Card className="gap-5 rounded-2xl border-border bg-card p-6 shadow-2xs motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
    <div className="flex flex-col gap-1">
      <h2 className="flex items-center gap-2 text-base font-bold text-foreground"><Sparkles aria-hidden className="size-4 text-accent-text" />{t('aiSuggestions', { n: suggestions.length })}</h2>
      <p className="text-sm text-muted-foreground">{t('aiHint')}</p>
    </div>
    {note && <p role="status" className="text-sm text-muted-foreground">{note}</p>}
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {suggestions.map((s, i) => <li key={i} className="flex items-start gap-3 rounded-xl border border-border p-4">
        <input type="checkbox" className={`mt-1 size-4 ${touch}`} checked={s.on} aria-label={t('pick', { title: t('suggestion', { n: i + 1 }) })} onChange={e => onChange(suggestions.map((x, j) => j === i ? { ...x, on: e.target.checked } : x))} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={fieldLabel}>{t('suggestion', { n: i + 1 })}</span>
            <Button type="button" size="sm" variant="outline" className={touch} onClick={() => setEditing(i)}>{t('editSuggestion')}</Button>
          </div>
          {s.q.front !== null
            ? <div className="grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs font-semibold text-muted-foreground">{t('faceFront')}</p><p className="text-sm [overflow-wrap:anywhere]">{s.q.front}</p></div>
                <div><p className="text-xs font-semibold text-muted-foreground">{t('faceBack')}</p><p className="text-sm [overflow-wrap:anywhere]">{s.q.back}</p></div>
              </div>
            : <>
                <p className="text-sm font-medium [overflow-wrap:anywhere]">{s.q.content}</p>
                {s.q.codeSnippet && <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs"><code>{s.q.codeSnippet}</code></pre>}
                <ol className="m-0 flex list-none flex-col gap-1.5 p-0">{(s.q.options ?? []).map((option, k) => <li key={k} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${k === s.q.correctIndex ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg' : 'border-border'}`}>
                  <span className="font-semibold">{String.fromCharCode(65 + k)}.</span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option}</span>
                  {k === s.q.correctIndex && <span className="flex shrink-0 items-center gap-1 text-xs font-semibold"><Check aria-hidden className="size-3.5" />{t('showAnswer')}</span>}
                </li>)}</ol>
              </>}
          {s.q.explanation && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold text-foreground">{t('explanation')}: </span>{s.q.explanation}</p>}
        </div>
      </li>)}
    </ul>
    {problem && <p role="alert" className="rounded-lg border border-border bg-tone-rose-bg px-3 py-2 text-sm text-danger">{problem}</p>}
    {suggestions.length > 0 && <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" className={touch} onClick={() => onChange(suggestions.map(s => ({ ...s, on: true })))}>{t('selectAll')}</Button>
      <Button type="button" size="sm" variant="outline" className={touch} onClick={() => onChange(suggestions.map(s => ({ ...s, on: false })))}>{t('clearAll')}</Button>
      <Button type="button" size="sm" className={touch} disabled={!selected.length || saving} onClick={add}>{t('addSelected')} ({selected.length})</Button>
    </div>}
    {editing !== null && <QuestionDialog language={language} type={type} number={editing + 1} initial={suggestions[editing].q} onClose={() => setEditing(null)}
      onDone={q => { onChange(suggestions.map((s, j) => j === editing ? { ...s, q } : s)); setEditing(null) }} />}
  </Card></div>
}

/** `/author/exercises/new` creates the metadata only; `/:id/edit` edits metadata + questions with one Save (PATCH then PUT, each with the fresh `version`). */
export function ExerciseEditorPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = exerciseText(language)
  const { id } = useParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  const [load, setLoad] = useState<Load>(id ? 'loading' : 'ready')
  const [set, setSet] = useState<ExerciseSet | null>(null)
  const [info, setInfo] = useState<ExerciseInfo>(NEW_INFO)
  const [questions, setQuestions] = useState<ExerciseQuestion[]>([])
  const [topics, setTopics] = useState<ArticleOption[]>([])
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<{ index: number | null; q: ExerciseQuestion } | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [previewing, setPreviewing] = useState(false)
  const [confirm, setConfirm] = useState<'submit' | 'withdraw' | null>(null)
  const [conflict, setConflict] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiBusy, setAiBusy] = useState<number | null>(null)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const saved = useRef(sigOf(NEW_INFO, []))
  const current = useRef(saved.current)
  const version = useRef(0)
  const loadedId = useRef<string | null>(null)
  const inflight = useRef(false)

  current.current = sigOf(info, questions)
  const differs = () => current.current.info !== saved.current.info || current.current.questions !== saved.current.questions
  const dirty = differs()
  const dirtyNow = useCallback(differs, [])

  const apply = useCallback((next: ExerciseSet) => {
    const nextInfo = infoOf(next), nextQuestions = questionsOf(next)
    saved.current = current.current = sigOf(nextInfo, nextQuestions)
    version.current = next.version; loadedId.current = next.id
    setSet(next); setInfo(nextInfo); setQuestions(nextQuestions)
  }, [])
  const fetchSet = useCallback(async (setId: string) => {
    setLoad('loading'); setError('')
    try { apply(await authorExercises.detail(setId)); setLoad('ready') }
    catch (e) { setLoad((e as { status?: number }).status === 404 ? 'notFound' : 'error'); setError(exerciseErrorText(e, language, t('loadError'))) }
  }, [apply, language])
  useEffect(() => { if (id && loadedId.current !== id) void fetchSet(id) }, [id, fetchSet])
  useEffect(() => { authorExercises.options().then(setTopics, () => {}) }, [])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirtyNow()) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirtyNow])

  const matrix = set ? exerciseActions(set) : null
  const readOnly = Boolean(matrix?.readOnly)
  const card = info.type === 'FLASHCARD'
  const infoProblems = tried ? infoErrors(info) : {}
  const questionProblems = tried ? questions.map(questionErrors) : []
  const enough = questions.length >= MIN_TO_SUBMIT[info.type]

  /** One write at a time; failures show their copy and a version conflict opens the reload dialog. */
  const write = async (action: () => Promise<unknown>) => {
    if (inflight.current) return false
    inflight.current = true; setBusy(true); setError(''); setMessage('')
    try { await action(); return true }
    catch (e) { if (isExerciseConflict(e)) setConflict(true); else setError(exerciseErrorText(e, language, t('loadError'))); return false }
    finally { inflight.current = false; setBusy(false) }
  }

  const save = async (): Promise<boolean> => {
    setTried(true)
    if (Object.keys(infoErrors(info)).length || questions.some(q => Object.keys(questionErrors(q)).length)) { setError(questions.some(q => Object.keys(questionErrors(q)).length) ? t('fixQuestions') : ''); return false }
    if (!set) {
      return write(async () => {
        const created = await authorExercises.create({ ...info, title: info.title.trim() })
        apply(created); setMessage(t('created')); navigate(`/author/exercises/${created.id}/edit`, { replace: true })
      })
    }
    if (!dirty) return true
    return write(async () => {
      let next = set
      if (current.current.info !== saved.current.info) { const updated = await authorExercises.update(set.id, version.current, { ...info, title: info.title.trim() }); next = { ...updated, questions: updated.questions ?? set.questions }
        // keep the fresh version and the saved metadata even if the questions PUT fails, so a retry is not a false conflict
        version.current = next.version; saved.current = { ...saved.current, info: current.current.info }; setSet(next) }
      if (current.current.questions !== saved.current.questions) next = await authorExercises.saveQuestions(set.id, next.version, questions)
      apply(next); setMessage(t('saved'))
    })
  }

  const change = (next: ExerciseSet) => { apply(next); setMessage(t('done')) }
  const confirmed = async () => {
    const action = confirm
    setConfirm(null)
    if (!set || !action) return
    await write(async () => { const next = await (action === 'submit' ? authorExercises.submit(set.id) : authorExercises.withdraw(set.id)); apply(next); setMessage(t(action === 'submit' ? 'submitted' : 'done')) })
  }
  const submit = async () => { if (!dirty || await save()) setConfirm('submit') }
  const move = (i: number, by: -1 | 1) => setQuestions(q => { const next = [...q];[next[i], next[i + by]] = [next[i + by], next[i]]; return next })
  const commit = (q: ExerciseQuestion) => { if (editing) setQuestions(old => editing.index === null ? [...old, q] : old.map((x, i) => i === editing.index ? q : x)); setEditing(null) }
  const ai = set && !readOnly && <AiPanel language={language} setId={set.id} ensureSaved={() => save()} version={() => version.current} onBusy={setAiBusy}
    onVersion={v => { version.current = v; setSet(s => s && { ...s, version: v, aiAssisted: true }) }} onConflict={() => setConflict(true)}
    onResult={more => { setSuggestions(old => [...old, ...more.map(q => ({ q, on: true }))]); setAiOpen(false) }} />
  const aiResults = set && !readOnly && <AiResults language={language} type={info.type} total={questions.length} saving={busy} count={aiBusy} suggestions={suggestions} onChange={setSuggestions} onAdd={more => setQuestions(old => [...old, ...more])} />

  if (load === 'loading') return <main aria-busy="true" aria-label={t('loading')} className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8"><Skeleton className="h-8 w-72" /><Skeleton className="h-64 w-full" /></main>
  if (load !== 'ready') return <main className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-16 text-center">
    <p role="alert" className="text-base font-semibold">{load === 'notFound' ? t('notFound') : error}</p>
    {load === 'error' ? <Button className={touch} onClick={() => id && void fetchSet(id)}><RefreshCw />{t('retry')}</Button> : <Button asChild className={touch}><Link to="/author/exercises">{t('toList')}</Link></Button>}
  </main>

  const minNeeded = MIN_TO_SUBMIT[info.type]
  const progressPct = Math.min(100, Math.round((questions.length / minNeeded) * 100))

  return <main className="tw-page flex w-full flex-col">
    {dataRouter && <LeaveGuard dirty={dirtyNow} language={language} />}
    <header className="tv-hero-wash sticky top-16 z-10 w-full border-b border-border backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <Link to="/author/exercises" className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${touch}`}><ArrowLeft aria-hidden className="size-3.5" />{t('back')}</Link>
            <h1 className="min-w-0 text-xl font-extrabold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">{set?.title ?? t('newSet')}</h1>
            {set && <Badge tone={exerciseTone(set.status)}>{statusLabel[set.status][language]}</Badge>}
            {set && <Badge tone="slate">{typeLabel[set.type][language]}</Badge>}
            {dirty && set && !readOnly && <span className="inline-flex items-center gap-1.5 rounded-full border border-tone-amber-border bg-tone-amber-bg px-2.5 py-0.5 text-xs font-semibold text-tone-amber-fg">
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {language === 'vi' ? 'Chưa lưu' : 'Unsaved'}
            </span>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {set && <Button variant="outline" size="sm" className={`rounded-full bg-card/85 ${touch}`} onClick={() => setPreviewing(true)}><Eye />{t('preview')}</Button>}
            {readOnly && matrix && matrix.actions.map(action => action === 'delete' ? null : <Button key={action} variant="outline" size="sm" className={`rounded-full bg-card/85 ${touch}`} disabled={busy}
              onClick={() => action === 'withdraw' ? setConfirm('withdraw') : void write(async () => {
                if (action === 'copy') { const copy = await authorExercises.copy(set!.id); navigate(`/author/exercises/${copy.id}/edit`) }
                else change(await authorExercises.visibility(set!.id, action === 'hide' ? 'HIDE' : 'UNHIDE'))
              })}>{t(action)}</Button>)}
            {!readOnly && <Button size="sm" className={`rounded-full px-5 ${touch}`} disabled={busy} onClick={() => void save()}><Save />{busy ? t('saving') : set ? t('save') : t('create')}{dirty && set && <span aria-label={t('unsaved')}>•</span>}</Button>}
            {!readOnly && set && <Button variant="outline" size="sm" className={`rounded-full bg-card/85 ${touch}`} disabled={busy || !enough} onClick={() => void submit()}><Send />{t('submit')}</Button>}
          </div>
        </div>
        {!set && <div aria-hidden className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 font-semibold text-accent-text">
            <span className="tabular-nums">1.</span>{language === 'vi' ? 'Thông tin bộ bài tập' : 'Set overview'}
          </span>
          <span className="hidden h-px w-6 bg-border sm:inline-block" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1 font-medium text-muted-foreground">
            <span className="tabular-nums">2.</span>{language === 'vi' ? 'Thêm câu hỏi / tạo AI & Gửi duyệt' : 'Add questions / AI & Submit'}
          </span>
        </div>}
      </div>
    </header>

    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      {set?.status === 'CHANGES_REQUESTED' && set.moderationNote && <p role="status" className="flex items-start gap-2 rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3 text-sm text-tone-amber-fg"><AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /><span>{t('changesRequested')}: “{set.moderationNote}”</span></p>}
      {readOnly && <p role="status" className="flex items-start gap-2 rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm"><Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-text" />{set?.status === 'PENDING' ? t('readOnlyPending') : t('readOnly')}</p>}
      {error && <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm text-tone-green-fg">{message}</p>}

      <div className={ai && !isMobile ? 'grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_360px]' : 'flex w-full flex-col gap-6'}>
        <fieldset disabled={busy} className="m-0 flex w-full min-w-0 flex-col gap-6 border-0 p-0"> {/* locked while saving so a response cannot overwrite newer edits */}
          <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
                  {card ? <Layers aria-hidden className="size-4" /> : <ListChecks aria-hidden className="size-4" />}
                </span>
                <div className="flex flex-col">
                  <h2 className="text-base font-bold text-foreground">{t('info')}</h2>
                  <span className="text-xs text-muted-foreground">{!set ? (language === 'vi' ? 'Điền tiêu đề, chủ đề, độ khó và loại bài tập để bắt đầu' : 'Fill title, topic, difficulty and format to begin') : (language === 'vi' ? 'Chủ đề, độ khó và mô tả hiển thị cho học viên' : 'Topic, difficulty and overview shown to learners')}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-12">
                <div className="flex flex-col gap-1.5 md:col-span-8">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="ex-title" className={fieldLabel}>{t('titleField')} *</Label>
                    <span className={`text-xs tabular-nums ${info.title.trim().length >= 5 ? 'font-medium text-tone-green-fg' : 'text-muted-foreground'}`}>{info.title.trim().length}/255</span>
                  </div>
                  <Input id="ex-title" placeholder={language === 'vi' ? 'Ví dụ: Luyện tập SQL JOIN & Subquery thực chiến' : 'e.g. Practical SQL JOIN & Subquery Drill'} className="h-10 rounded-xl bg-background font-medium" disabled={readOnly} value={info.title} aria-invalid={Boolean(infoProblems.title)} onChange={e => setInfo({ ...info, title: e.target.value })} />
                  <Problem id="ex-title-error" text={infoProblems.title && t(infoProblems.title)} />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-4">
                  <Label htmlFor="ex-topic" className={fieldLabel}>{t('topic')} *</Label>
                  <NativeSelect id="ex-topic" className={`h-10 rounded-xl bg-background ${touch}`} disabled={readOnly} value={info.topicId} onChange={e => setInfo({ ...info, topicId: e.target.value })}>
                    <NativeSelectOption value="">{t('chooseTopic')}</NativeSelectOption>
                    {topics.map(o => <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>)}
                    {set && !topics.some(o => o.id === set.topic.id) && <NativeSelectOption value={set.topic.id}>{set.topic.name}</NativeSelectOption>}
                  </NativeSelect>
                  <Problem id="ex-topic-error" text={infoProblems.topicId && t(infoProblems.topicId)} />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="ex-description" className={fieldLabel}>{t('description')}</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">{info.description.length}/2.000</span>
                </div>
                <Textarea id="ex-description" rows={3} placeholder={language === 'vi' ? 'Giới thiệu ngắn mục tiêu ôn tập, kiến thức bao phủ và gợi ý cho học viên...' : 'Briefly describe what learners will practice and reinforce...'} className="rounded-xl bg-background text-sm" disabled={readOnly} value={info.description} aria-invalid={Boolean(infoProblems.description)} onChange={e => setInfo({ ...info, description: e.target.value })} />
                <Problem id="ex-description-error" text={infoProblems.description && t(infoProblems.description)} />
              </div>

              <div className="grid gap-4 rounded-xl border border-border/80 bg-muted/20 p-4 sm:grid-cols-2">
                <fieldset className="flex flex-col gap-2" disabled={readOnly}>
                  <legend className={`${fieldLabel} mb-1`}>{t('difficulty')} *</legend>
                  <div className="flex flex-wrap gap-2">{DIFFICULTIES.map(d => <label key={d} className={`flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold transition-colors has-checked:border-primary has-checked:bg-primary-soft has-checked:text-accent-text ${touch}`}><input type="radio" name="difficulty" className="size-3.5 accent-primary" checked={info.difficulty === d} onChange={() => setInfo({ ...info, difficulty: d })} />{difficultyLabel[d][language]}</label>)}</div>
                </fieldset>
                <fieldset className="flex flex-col gap-2">
                  <legend className={`${fieldLabel} mb-1`}>{t('typeField')} *</legend>
                  {set ? <p className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground">{card ? <Layers aria-hidden className="size-4 text-accent-text" /> : <ListChecks aria-hidden className="size-4 text-accent-text" />}{typeLabel[info.type][language]} <span className="text-xs font-normal text-muted-foreground">· {t('typeLocked')}</span></p>
                    : <div className="grid gap-2 sm:grid-cols-2">{TYPES.map(v => <div key={v} onClick={() => setInfo({ ...info, type: v })} className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors ${info.type === v ? 'border-primary bg-primary-soft text-accent-text' : 'border-border bg-card text-foreground hover:border-primary/40'} ${touch}`}>
                      <label htmlFor={`ex-type-${v}`} className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                        <input id={`ex-type-${v}`} type="radio" name="type" className="size-3.5 shrink-0 accent-primary" checked={info.type === v} onChange={() => setInfo({ ...info, type: v })} />
                        {typeLabel[v][language]}
                      </label>
                      <p className="pl-5.5 text-[11px] font-normal text-muted-foreground">{v === 'MULTIPLE_CHOICE' ? (language === 'vi' ? 'Chọn đáp án, chấm điểm ngay' : 'Auto-graded options') : (language === 'vi' ? 'Thẻ 2 mặt lật ghi nhớ' : '2-sided recall cards')}</p>
                    </div>)}</div>}
                  {!set && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Info aria-hidden className="size-3.5 shrink-0" />{t('typeLocked')}</p>}
                </fieldset>
              </div>
            </div>
          </Card>

          {set && <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-foreground">{t(card ? 'cardsHeading' : 'questionsHeading')} ({questions.length}/{MAX_QUESTIONS})</h2>
                {!readOnly && <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${enough ? 'border-tone-green-border bg-tone-green-bg text-tone-green-fg' : 'border-tone-amber-border bg-tone-amber-bg text-tone-amber-fg'}`}>
                  {enough && <CheckCircle2 aria-hidden className="size-3" />}
                  {enough ? (language === 'vi' ? 'Đủ điều kiện gửi duyệt' : 'Ready to submit') : (language === 'vi' ? `Cần thêm ${minNeeded - questions.length}` : `${minNeeded - questions.length} more needed`)}
                </span>}
              </div>
              <div className="flex items-center gap-2">
                {!readOnly && isMobile && <Button variant="outline" size="sm" className={`rounded-full border-primary-soft-border bg-primary-soft text-accent-text ${touch}`} onClick={() => setAiOpen(true)}><Sparkles />{t('ai')}</Button>}
                {!readOnly && <Button type="button" variant="outline" size="sm" className={`rounded-full bg-card ${touch}`} disabled={questions.length >= MAX_QUESTIONS} onClick={() => setEditing({ index: null, q: emptyQuestion(info.type) })}><Plus className="size-3.5" />{t(card ? 'addCard' : 'addQuestion')}</Button>}
              </div>
            </div>
            <div className="flex flex-col gap-4 p-5 sm:p-6">
              {!readOnly && !enough && <div className="flex flex-col gap-2 rounded-xl border border-tone-amber-border/70 bg-tone-amber-bg/35 px-4 py-3 text-sm text-tone-amber-fg">
                <p className="font-medium">{t('notReady')}</p>
                <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-background/70">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
                </div>
              </div>}
              {questions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/15 px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-foreground">{language === 'vi' ? (card ? 'Chưa có thẻ ghi nhớ nào' : 'Chưa có câu hỏi nào') : (card ? 'No flashcards yet' : 'No questions yet')}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{language === 'vi' ? 'Nhấn nút thêm thủ công hoặc dùng khung Trợ lý AI ở bên phải để tạo nhanh bộ câu hỏi gợi ý.' : 'Add manually or use the AI assistant panel on the right to draft suggestions.'}</p>
                </div>
              ) : (
                <ol className="m-0 flex list-none flex-col gap-3 p-0">
                  {questions.map((q, i) => {
                    const isOpen = readOnly || Boolean(expanded[i])
                    const hasErr = Object.keys(questionProblems[i] ?? {}).length > 0
                    const correctLetter = !card && q.correctIndex !== null ? String.fromCharCode(65 + q.correctIndex) : null
                    const correctText = !card && q.correctIndex !== null && q.options ? q.options[q.correctIndex] : null
                    return <li key={i} className={`flex flex-col gap-3 rounded-xl border bg-background/50 p-4 transition-colors ${hasErr ? 'border-tone-rose-border bg-tone-rose-bg/15' : 'border-border hover:border-primary/35'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-primary-soft-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[.05em] text-accent-text">{t(card ? 'card' : 'question', { n: i + 1 })}</span>
                          {q.codeSnippet && <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><Code2 aria-hidden className="size-3" />{q.codeLanguage || 'Code'}</span>}
                          {!card && correctLetter && <span className="inline-flex items-center gap-1 rounded-full border border-tone-green-border bg-tone-green-bg px-2 py-0.5 text-[11px] font-semibold text-tone-green-fg"><Check aria-hidden className="size-3" />{language === 'vi' ? `Đáp án ${correctLetter}` : `Answer ${correctLetter}`}</span>}
                          {q.explanation?.trim() && <span className="hidden items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground sm:inline-flex"><Lightbulb aria-hidden className="size-3 text-accent-text" />{t('explanation')}</span>}
                        </div>
                        <span className="flex flex-wrap items-center gap-1">
                          {!readOnly && <Button type="button" variant="ghost" size="sm" className={`h-8 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground ${touch}`} onClick={() => setExpanded(old => ({ ...old, [i]: !old[i] }))}>
                            {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                            {isOpen ? (language === 'vi' ? 'Thu gọn' : 'Collapse') : (language === 'vi' ? 'Xem chi tiết' : 'Details')}
                          </Button>}
                          {!readOnly && <>
                            <Button type="button" variant="ghost" size="icon" className={`size-8 rounded-lg ${touch}`} disabled={i === 0} aria-label={`${t('moveUp')} ${i + 1}`} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                            <Button type="button" variant="ghost" size="icon" className={`size-8 rounded-lg ${touch}`} disabled={i === questions.length - 1} aria-label={`${t('moveDown')} ${i + 1}`} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                            <Button type="button" variant="outline" size="sm" className={`rounded-lg ${touch}`} aria-label={`${t('edit')} ${i + 1}`} onClick={() => setEditing({ index: i, q })}>{t('edit')}</Button>
                            <Button type="button" variant="outline" size="sm" className={`rounded-lg text-danger hover:bg-tone-rose-bg/50 hover:text-danger ${touch}`} aria-label={`${t('removeQuestion')} ${i + 1}`} onClick={() => setQuestions(old => old.filter((_, j) => j !== i))}>{t('removeQuestion')}</Button>
                          </>}
                        </span>
                      </div>
                      {!isOpen ? (
                        <div className="flex flex-col gap-1.5">
                          <p className="line-clamp-2 text-sm font-medium text-foreground [overflow-wrap:anywhere]">{plain(q) || '—'}</p>
                          {card && q.back?.trim() && <p className="line-clamp-1 text-xs text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold text-foreground/80">{t('faceBack')}:</span> {q.back}</p>}
                          {!card && correctText && <p className="line-clamp-1 text-xs text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold text-tone-green-fg">{correctLetter}.</span> {correctText}</p>}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3 border-t border-border/70 pt-3">
                          {card ? (
                            <div className="grid gap-3 md:grid-cols-2">
                              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5">
                                <span className={fieldLabel}>{t('faceFront')}</span>
                                <MarkdownContent content={q.front ?? ''} language={language} />
                              </div>
                              <div className="flex flex-col gap-1.5 rounded-xl border border-tone-green-border/70 bg-tone-green-bg/20 p-3.5">
                                <span className={fieldLabel}>{t('faceBack')}</span>
                                <MarkdownContent content={q.back ?? ''} language={language} />
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="text-sm leading-relaxed text-foreground"><MarkdownContent content={q.content ?? ''} language={language} /></div>
                              {q.codeSnippet && <MarkdownContent content={fenced(q.codeSnippet, q.codeLanguage)} language={language} />}
                              <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
                                {(q.options ?? []).map((opt, oi) => (
                                  <li key={oi} className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 ${oi === q.correctIndex ? 'border-tone-green-border bg-tone-green-bg font-medium text-tone-green-fg' : 'border-border bg-card text-foreground'}`}>
                                    <span className="font-bold">{String.fromCharCode(65 + oi)}.</span>
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{opt}</span>
                                    {oi === q.correctIndex && <span className="inline-flex items-center gap-1 text-xs font-bold"><CircleCheck aria-hidden className="size-3.5" />{t('showAnswer')}</span>}
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                          {q.explanation?.trim() && <div className="flex flex-col gap-1 rounded-xl border border-border/80 bg-muted/35 p-3.5 text-sm">
                            <span className={`${fieldLabel} inline-flex items-center gap-1.5`}><Lightbulb aria-hidden className="size-3.5 text-accent-text" />{t('explanation')}</span>
                            <MarkdownContent content={q.explanation} language={language} />
                          </div>}
                        </div>
                      )}
                      {hasErr && <p role="alert" className="text-xs text-danger">{t(card ? 'cardInvalid' : 'questionInvalid', { n: i + 1 })}</p>}
                    </li>
                  })}
                </ol>
              )}
            </div>
          </Card>}
          {aiResults}
        </fieldset>
        {ai && !isMobile && <aside aria-label={t('ai')} className="lg:sticky lg:top-40 lg:self-start"><Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card py-0 shadow-2xs">
          <div className="tv-hero-wash flex items-center gap-2.5 border-b border-border px-5 py-4">
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text"><Sparkles aria-hidden className="size-4" /></span>
            <h2 className="text-base font-bold text-foreground">{t('ai')}</h2>
          </div>
          <div className="p-5">{ai}</div>
        </Card></aside>}
      </div>
    </div>

    {ai && isMobile && <Sheet open={aiOpen} onOpenChange={setAiOpen}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-2xl p-0">
        <SheetHeader className="tv-hero-wash border-b border-border p-4 pr-14"><SheetTitle className="flex items-center gap-2"><Sparkles aria-hidden className="size-4 text-accent-text" />{t('ai')}</SheetTitle><SheetDescription>{t('aiHint')}</SheetDescription></SheetHeader>
        <div className="p-4">{ai}</div>
      </SheetContent>
    </Sheet>}
    {editing && <QuestionDialog language={language} type={info.type} number={(editing.index ?? questions.length) + 1} initial={editing.q} onClose={() => setEditing(null)} onDone={commit} />}
    {previewing && <PreviewDialog language={language} questions={questions} onClose={() => setPreviewing(false)} />}

    <AlertDialog open={confirm !== null}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t(confirm === 'withdraw' ? 'withdrawTitle' : 'submitTitle')}</AlertDialogTitle>{confirm === 'submit' && <AlertDialogDescription>{t('submitText')}</AlertDialogDescription>}</AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={touch} onClick={() => setConfirm(null)}>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction className={touch} onClick={() => void confirmed()}>{t(confirm === 'withdraw' ? 'withdraw' : 'submit')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={conflict}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t('conflictTitle')}</AlertDialogTitle></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogAction className={touch} onClick={() => { setConflict(false); if (id) void fetchSet(id) }}>{t('reload')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <BackToTopButton {...scrollLabels(language)} className="bottom-6 max-md:bottom-24" />
  </main>
}
