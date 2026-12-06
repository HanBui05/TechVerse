import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, RefreshCw, Sparkles, Square } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { AiOutlineEditor } from '../../../components/articles/AiOutlineEditor'
import { aiErrorText, aiText } from '../../../data/aiAssistI18n'
import { courseText } from '../../../data/courseI18n'
import { aiAssist, draftBytes, MAX_DRAFT_BYTES, outlineErrors, sha256Hex, type OutlineDraft } from '../../../services/aiAssistService'
import type { AiDraftRequest, AiLength, AiQuota, AiStreamEvent } from '../../../types/aiAssist'
import type { Language } from '../../../types/preferences'

const LENGTHS: AiLength[] = ['SHORT', 'MEDIUM', 'LONG']
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const label = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
const fits = (text: string, min: number, max: number) => { const n = text.trim().length; return n >= min && n <= max }
export const aiSessionKey = (courseId: string, lessonKey: string) => `techverse-ai-lesson:v1:${courseId}:${lessonKey}`

export type AiLessonDraft = { title: string; summary: string; content: string; generationId: string }
type Form = { title: string; idea: string; length: AiLength; targetAudience: string }
type Completed = { generationId: string; content: string; sha: string }
type Saved = { form: Form; outline: OutlineDraft | null; completed?: Completed }
type Run = { kind: 'idle' } | { kind: 'streaming'; text: string; total: number } | { kind: 'stopped' | 'failed'; text: string; error?: unknown }

type Props = { language: Language; open: boolean; courseId: string; lessonKey: string; title: string; summary: string; onClose: () => void; onUse: (draft: AiLessonDraft) => void }

/** AI draft for one lesson (wireframe 3a-7): same outline → SSE → verified-hash flow as the article, but the server takes the course taxonomy (`targetType=LESSON`). */
export function CourseAiSheet({ language, open, courseId, lessonKey, title, summary, onClose, onUse }: Props) {
  const t = aiText(language)
  const c = courseText(language)
  const key = aiSessionKey(courseId, lessonKey)
  const [initial] = useState<Saved | null>(() => { try { return JSON.parse(sessionStorage.getItem(key) ?? 'null') } catch { return null } })
  const [form, setForm] = useState<Form>(initial?.form ?? { title, idea: summary.trim().length >= 20 ? summary.trim() : '', length: 'MEDIUM', targetAudience: '' })
  const [outline, setOutline] = useState<OutlineDraft | null>(initial?.outline ?? null)
  const [completed, setCompleted] = useState<Completed | null>(null)
  const [run, setRun] = useState<Run>({ kind: 'idle' })
  const [quota, setQuota] = useState<{ outline: AiQuota | null; draft: AiQuota | null }>({ outline: null, draft: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const generationId = useRef<string | null>(null)
  const stopped = useRef(false)
  const streaming = run.kind === 'streaming'
  // Follow the step that just started or answered instead of leaving the Author at the old scroll position.
  const [outlineRun, setOutlineRun] = useState(0)
  const errorBox = useRef<HTMLDivElement>(null)
  const outlineBox = useRef<HTMLElement>(null)
  const streamBox = useRef<HTMLElement>(null)
  const resultBox = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // Scroll only the dialog body: scrollIntoView also scrolls the overflow-hidden dialog, pushing the header out and leaving a blank gap under the footer.
  const follow = (box: { current: HTMLElement | null }) => requestAnimationFrame(() => {
    if (box.current && scroller.current) scroller.current.scrollTo?.({ top: box.current.offsetTop - 16, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })
  useEffect(() => { if (error) follow(errorBox) }, [error])
  useEffect(() => { if (outlineRun) follow(outlineBox) }, [outlineRun])
  useEffect(() => { if (streaming) follow(streamBox) }, [streaming])
  useEffect(() => { if (run.kind === 'failed' || run.kind === 'stopped' || completed) follow(resultBox) }, [run.kind, completed])

  // A restored completed buffer is trusted again only after its hash is recomputed.
  useEffect(() => {
    const saved = initial?.completed
    if (saved) void sha256Hex(saved.content).then(sha => { if (sha === saved.sha) setCompleted(saved); else setError(aiErrorText('AI_STREAM_INTEGRITY_FAILED', language)) })
  }, [initial, language])
  useEffect(() => { sessionStorage.setItem(key, JSON.stringify({ form, outline, ...(completed ? { completed } : {}) } satisfies Saved)) }, [key, form, outline, completed])
  useEffect(() => { if (open) void aiAssist.quota().then(q => setQuota({ outline: q.outline, draft: q.draft }), () => {}) }, [open])

  const stop = (quiet = false) => {
    stopped.current = true; abort.current?.abort()
    if (generationId.current) void aiAssist.cancel(generationId.current).catch(() => {})
    if (!quiet) setRun(r => ({ kind: 'stopped', text: r.kind === 'streaming' ? r.text : '' }))
  }
  // Closing the Sheet mid-stream is Stop; unmounting releases the backend slot too.
  const close = () => { if (streaming) stop(true); setRun(r => r.kind === 'streaming' ? { kind: 'stopped', text: r.text } : r); onClose() }
  useEffect(() => () => { if (abort.current && !stopped.current) { stopped.current = true; abort.current.abort(); if (generationId.current) void aiAssist.cancel(generationId.current).catch(() => {}) } }, [])

  const setField = <K extends keyof Form>(name: K, value: Form[K]) => { setForm(old => ({ ...old, [name]: value })); setCompleted(null) }
  const formValid = fits(form.idea, 20, 4000) && fits(form.targetAudience, 3, 200) && (!form.title.trim() || fits(form.title, 5, 255))
  const fail = (e: unknown) => { const q = (e as { quota?: AiQuota | null })?.quota; if (q) setQuota(old => ({ ...old, outline: q })); setError(aiErrorText(e, language)) }

  const generateOutline = async () => {
    if (!formValid || busy || streaming) return
    setBusy(true); setError('')
    try {
      const result = await aiAssist.outline({ targetType: 'LESSON', courseId, ...(form.title.trim() ? { title: form.title.trim() } : {}), idea: form.idea.trim(), length: form.length, targetAudience: form.targetAudience.trim() })
      const { title: heading, summary: text, tagIds, suggestedTagIds, sections } = result.outline
      setOutline({ title: heading, summary: text, tagIds, suggestedTagIds, sections }); setQuota(q => ({ ...q, outline: result.quota })); setCompleted(null); setShowErrors(false); setOutlineRun(n => n + 1)
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const writeDraft = async () => {
    if (!outline || streaming || busy) return
    setError('')
    if (Object.keys(outlineErrors(outline)).length) { setShowErrors(true); setError(t('fixOutline')); return }
    const body: AiDraftRequest = { targetType: 'LESSON', courseId, title: outline.title.trim(), summary: outline.summary.trim(), idea: form.idea.trim(), length: form.length, targetAudience: form.targetAudience.trim(), sections: outline.sections.map(s => ({ heading: s.heading.trim(), subsections: s.subsections.map(sub => sub.trim()) })) }
    if (draftBytes(body) > MAX_DRAFT_BYTES) { setError(t('tooLarge')); return }
    const controller = new AbortController()
    abort.current = controller; stopped.current = false; generationId.current = null
    let buffer = ''
    let terminal: AiStreamEvent | null = null
    setCompleted(null); setRun({ kind: 'streaming', text: '', total: body.sections.length })
    const onEvent = (event: AiStreamEvent) => {
      if (stopped.current || terminal) return
      if (event.type === 'metadata') generationId.current = event.generationId
      else if (event.type === 'delta') { buffer += event.text; setRun(r => r.kind === 'streaming' ? { ...r, text: buffer } : r) }
      else { terminal = event; if (event.quotaRemaining !== null) setQuota(q => ({ ...q, draft: { limit: q.draft?.limit ?? null, remaining: event.quotaRemaining! } })) }
    }
    try { await aiAssist.streamDraft(body, controller.signal, onEvent, q => setQuota(old => ({ ...old, draft: q }))) }
    catch (e) { if (!stopped.current) { const q = (e as { quota?: AiQuota | null })?.quota; if (q) setQuota(old => ({ ...old, draft: q })); setRun({ kind: 'failed', text: buffer, error: e }) } return }
    finally { abort.current = null }
    if (stopped.current) return
    const end = terminal as AiStreamEvent | null
    if (end?.type === 'cancelled') { setRun({ kind: 'stopped', text: buffer }); return }
    if (end?.type === 'error') { setRun({ kind: 'failed', text: buffer, error: end }); return }
    if (end?.type !== 'completed') { setRun({ kind: 'failed', text: buffer, error: new TypeError('stream ended without a terminal event') }); return }
    const sha = await sha256Hex(buffer)
    if (!end.validated || sha !== end.contentSha256) { setRun({ kind: 'failed', text: buffer, error: 'AI_STREAM_INTEGRITY_FAILED' }); return }
    setCompleted({ generationId: end.generationId, content: buffer, sha }); setRun({ kind: 'idle' })
  }

  const quotaLine = (name: 'quotaOutline' | 'quotaDraft', q: AiQuota | null) => <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums">{t(name, { value: q ? t('quota', { remaining: q.remaining, limit: q.limit ?? '—' }) : '—' })}</span>
  const draftOut = quota.draft?.remaining === 0
  const preview = (text: string, name: string) => <div role="region" aria-label={name} tabIndex={0} className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-border bg-muted/35 p-4 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring"><pre className="m-0 font-sans text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</pre></div>
  const done = run.kind === 'streaming' ? Math.min((run.text.match(/^## /gm) ?? []).length, run.total) : 0
  const streamPct = run.kind === 'streaming' && run.total > 0 ? Math.max(8, Math.round((done / run.total) * 100)) : 0
  const ideaOk = fits(form.idea, 20, 4000)
  const audienceOk = fits(form.targetAudience, 3, 200)
  const locked = busy || streaming

  return <Dialog open={open} onOpenChange={next => { if (!next) close() }}>
    <DialogContent closeLabel={c('close')} className="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-3xl">
      <DialogHeader className="tv-hero-wash border-b border-border px-6 py-5 pr-14 text-left">
        <DialogTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-foreground">
          <span className="flex size-8 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
            <Sparkles aria-hidden className="size-4" />
          </span>
          {c('aiSheetTitle')}
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">{c('aiNote')}</DialogDescription>
      </DialogHeader>
      <div ref={scroller} className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 py-5 [scrollbar-width:thin]">
        {error && <div ref={errorBox} role="alert" className="scroll-mt-4 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">{error}</div>}
        <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-background/50 p-4 sm:p-5" aria-label={t('step1')}>
          <h3 className="text-sm font-bold text-foreground">{t('step1')}</h3>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ai-lesson-title" className={label}>{t('titleField')}</Label><Input id="ai-lesson-title" value={form.title} maxLength={255} readOnly={locked} placeholder={language === 'vi' ? 'Để trống nếu muốn AI tự gợi ý...' : 'Leave blank to let AI suggest...'} className={`h-10 rounded-xl bg-card ${touch}`} onChange={e => setField('title', e.target.value)} /></div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="ai-lesson-idea" className={label}>{t('idea')} *</Label>
              <span className="inline-flex items-center gap-2 text-xs tabular-nums">
                <span className={`inline-flex items-center gap-1 ${ideaOk ? 'font-medium text-tone-green-fg' : 'text-muted-foreground'}`}>
                  {ideaOk && <CheckCircle2 aria-hidden className="size-3" />}
                  {language === 'vi' ? 'Tối thiểu 20 ký tự' : 'Min 20 chars'}
                </span>
                <span className="text-muted-foreground">· {form.idea.length}/4000</span>
              </span>
            </div>
            <Textarea id="ai-lesson-idea" rows={4} maxLength={4000} readOnly={locked} className="rounded-xl bg-card text-sm" placeholder={t('ideaPlaceholder')} value={form.idea} onChange={e => setField('idea', e.target.value)} />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="ai-lesson-audience" className={label}>{t('audience')} *</Label>
                <span className={`inline-flex items-center gap-1 text-xs ${audienceOk ? 'font-medium text-tone-green-fg' : 'text-muted-foreground'}`}>
                  {audienceOk && <CheckCircle2 aria-hidden className="size-3" />}
                  {language === 'vi' ? 'Tối thiểu 3 ký tự' : 'Min 3 chars'}
                </span>
              </div>
              <Input id="ai-lesson-audience" value={form.targetAudience} maxLength={200} readOnly={locked} placeholder={t('audiencePlaceholder')} className={`h-10 rounded-xl bg-card ${touch}`} onChange={e => setField('targetAudience', e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className={label}>{t('length')} *</span>
              <div role="radiogroup" aria-label={t('length')} className="flex w-fit flex-wrap gap-1 rounded-xl border border-border/70 bg-muted/60 p-1">
                {LENGTHS.map(length => <Button key={length} type="button" role="radio" aria-checked={form.length === length} variant={form.length === length ? 'default' : 'ghost'} size="sm" disabled={locked} className={`h-8 rounded-lg ${touch}`} onClick={() => setField('length', length)}>{t(length)}</Button>)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/70 pt-3">{quotaLine('quotaOutline', quota.outline)}
            <Button className={`rounded-full ${touch}`} disabled={!formValid || locked || quota.outline?.remaining === 0} onClick={() => void generateOutline()}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />}{busy ? t('generating') : outline ? t('otherOutline') : t('generateOutline')}</Button></div>
        </section>
        {outline && <section ref={outlineBox} className="flex scroll-mt-4 flex-col gap-3 rounded-xl border border-border bg-background/50 p-4 sm:p-5" aria-label={t('step2')}>
          <h3 className="text-sm font-bold text-foreground">{t('step2')}</h3>
          <AiOutlineEditor value={outline} tags={[]} onChange={next => { setOutline(next); setCompleted(null) }} showErrors={showErrors} disabled={locked} language={language} />
        </section>}
        {streaming && <section ref={streamBox} className="flex scroll-mt-4 flex-col gap-2.5 rounded-xl border border-primary/40 bg-card p-4">
          <p role="status" className="inline-flex items-center gap-2 text-sm font-medium text-foreground"><Loader2 aria-hidden className="size-4 animate-spin text-accent-text" />{t('progress', { done, total: run.total, seconds: 120 })}</p>
          <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${streamPct}%` }} /></div>
          {preview(run.text, t('preview'))}
        </section>}
        {(run.kind === 'stopped' || run.kind === 'failed') && <section ref={resultBox} className="flex scroll-mt-4 flex-col gap-2">
          <p role={run.kind === 'failed' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${run.kind === 'failed' ? 'border-tone-rose-border bg-tone-rose-bg text-danger' : 'border-tone-slate-border bg-tone-slate-bg text-tone-slate-fg'}`}>{run.kind === 'failed' ? aiErrorText(run.error, language) : t('stopped')}</p>
          {run.text && <details className="text-sm"><summary className={`cursor-pointer text-muted-foreground ${touch}`}>{t('partial')}</summary>{preview(run.text, t('partial'))}</details>}
        </section>}
        {completed && !streaming && <section ref={resultBox} className="flex scroll-mt-4 flex-col gap-2 rounded-xl border border-tone-green-border bg-card p-4">
          <div className="flex items-center gap-2"><h3 className="text-sm font-bold text-foreground">{t('completed')}</h3><Badge tone="green"><CheckCircle2 aria-hidden />{t('verified')}</Badge></div>
          {preview(completed.content, t('preview'))}
        </section>}
      </div>
      {outline && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-muted/20 px-6 py-4">
        <span className="mr-auto">{quotaLine('quotaDraft', quota.draft)}</span>
        {streaming ? <Button variant="destructive" className="min-h-11 min-w-11 rounded-full" onClick={() => stop()}><Square />{t('stop')}</Button>
          : completed ? <>
            <Button variant="outline" className={`rounded-full ${touch}`} disabled={busy || draftOut} onClick={() => void writeDraft()}><RefreshCw />{t('regenerate')}</Button>
            <Button className={`rounded-full ${touch}`} onClick={() => onUse({ title: outline.title.trim(), summary: outline.summary.trim(), content: completed.content, generationId: completed.generationId })}>{c('useDraft')}</Button></>
            : <Button className={`rounded-full ${touch}`} disabled={busy || draftOut} onClick={() => void writeDraft()}><Sparkles />{t('write')}</Button>}
      </div>}
    </DialogContent>
  </Dialog>
}
