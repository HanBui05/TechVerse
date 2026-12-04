import { useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, Maximize2, Minimize2, RefreshCw, Send, Sparkles, Square, TriangleAlert, X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { MarkdownContent } from '../../components/MarkdownContent'
import { tutorError, tutorText } from '../../data/courseI18n'
import { lessonTutor, TUTOR_HISTORY_PREFIX } from '../../services/courseService'
import type { AiQuota } from '../../types/aiAssist'
import type { Language } from '../../types/preferences'
import { touch } from './courseParts'

const MAX_QUESTION = 500
const MAX_HISTORY = 6 // messages, as the server accepts
const MAX_TURN_CHARS = 2000 // per history message, as the server accepts; AI answers can be longer
const SHOW_COUNT_FROM = 400
const MAX_SAVED_TURNS = 20

type Turn = { id: number; question: string; answer: string; status: 'streaming' | 'done' | 'stopped' | 'error'; cut: boolean; error?: ReturnType<typeof tutorError> }

// An answer still streaming when the tab reloaded can never finish, so it comes back as stopped.
function savedTurns(key: string): Turn[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.map((turn: Turn) => turn.status === 'streaming' ? { ...turn, status: 'stopped' as const } : turn) : []
  } catch { return [] }
}

/**
 * “Ask AI about this lesson”: opener beside the title plus a non-modal corner dock so readers can view/scroll
 * the lesson alongside the AI conversation without any dimmed backdrop.
 * The conversation is kept per lesson in sessionStorage; the page remounts this (`key`) per lesson, which also aborts a running answer.
 */
export function LessonTutor({ courseId, lessonId, language, authenticated, hasText, askLogin, onOpenChange: notifyOpenChange }: {
  courseId: string; lessonId: string; language: Language; authenticated: boolean; hasText: boolean; askLogin: () => void; onOpenChange?: (open: boolean) => void
}) {
  const t = tutorText(language)
  const titleId = useId()
  const descId = useId()
  const [open, setOpen] = useState(false)
  const [wide, setWide] = useState(false)
  const storageKey = `${TUTOR_HISTORY_PREFIX}${courseId}:${lessonId}`
  const [turns, setTurns] = useState<Turn[]>(() => savedTurns(storageKey))
  const [text, setText] = useState('')
  const [inputError, setInputError] = useState(false)
  const [quota, setQuota] = useState<AiQuota | null | undefined>(undefined) // undefined: not read yet, null: unreadable
  const [behind, setBehind] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const seq = useRef(Math.max(0, ...turns.map(turn => turn.id)))
  const quotaRevision = useRef(0)
  const refund = useRef<ReturnType<typeof setTimeout>>(undefined)
  const input = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const streaming = turns.some(turn => turn.status === 'streaming')
  const exhausted = quota?.remaining === 0
  const count = text.trim().length

  useEffect(() => () => { abort.current?.abort(); clearTimeout(refund.current) }, [])
  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(turns.slice(-MAX_SAVED_TURNS))) } catch { /* storage full or blocked: the chat still works, it just won't survive a reload */ }
  }, [storageKey, turns])
  // Auto-scroll to the newest text unless the reader scrolled up; then offer a jump instead.
  useEffect(() => {
    const el = log.current
    if (!el) return
    if (pinned.current) el.scrollTop = el.scrollHeight
    else setBehind(true)
  }, [turns, open])
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  const writeQuota = (value: AiQuota | null | ((old: AiQuota | null | undefined) => AiQuota | null | undefined)) => { quotaRevision.current++; setQuota(value) }
  const remainingNow = (remaining: number | null) => remaining === null ? void loadQuota() : writeQuota(old => ({ limit: old?.limit ?? null, remaining }))
  function loadQuota() {
    const revision = ++quotaRevision.current
    return lessonTutor.quota().then(value => { if (revision === quotaRevision.current) setQuota(value) }, () => { if (revision === quotaRevision.current) setQuota(old => old ?? null) })
  }

  // The server refunds a cut-off request only once it notices the closed connection, so read the allowance again a little later.
  const refreshQuotaSoon = () => { void loadQuota(); clearTimeout(refund.current); refund.current = setTimeout(() => void loadQuota(), 2500) }

  async function send(raw: string, retryId?: number) {
    const question = raw.trim()
    if (!question || question.length > MAX_QUESTION) { setInputError(true); return }
    if (streaming || exhausted) return
    setInputError(false)
    const id = retryId ?? ++seq.current
    const history = turns.filter(turn => turn.id !== id && turn.status !== 'streaming' && turn.answer)
      .flatMap(turn => [{ role: 'USER' as const, content: turn.question }, { role: 'ASSISTANT' as const, content: turn.answer.slice(0, MAX_TURN_CHARS) }]).slice(-MAX_HISTORY)
    const fresh: Turn = { id, question, answer: '', status: 'streaming', cut: false }
    setTurns(all => retryId === undefined ? [...all, fresh] : all.map(turn => turn.id === id ? fresh : turn))
    if (retryId === undefined) setText('')
    pinned.current = true
    const controller = new AbortController()
    abort.current = controller
    const patch = (change: Partial<Turn> | ((turn: Turn) => Partial<Turn>)) => setTurns(all => all.map(turn => turn.id === id ? { ...turn, ...(typeof change === 'function' ? change(turn) : change) } : turn))
    const fail = (error: unknown) => {
      patch({ status: 'error', error: tutorError(error, language) })
      if (error === 'AI_QUOTA_EXCEEDED' || (error as { code?: string })?.code === 'AI_QUOTA_EXCEEDED') remainingNow(0)
    }
    let ended = false
    try {
      await lessonTutor.stream(courseId, lessonId, { question, history }, controller.signal, event => {
        if (event.type === 'metadata') patch({ cut: !!event.contextTruncated })
        else if (event.type === 'delta') patch(turn => ({ answer: turn.answer + event.text }))
        else {
          ended = true
          if (event.type === 'error') fail(event.code); else patch({ status: event.type === 'completed' ? 'done' : 'stopped' })
          if (event.type !== 'error' || event.code !== 'AI_QUOTA_EXCEEDED') remainingNow(event.quotaRemaining)
        }
      }, opened => { if (opened) writeQuota(opened) })
      if (!ended) { fail(new TypeError('stream closed')); refreshQuotaSoon() }
    } catch (error) {
      if (controller.signal.aborted) { patch({ status: 'stopped' }); refreshQuotaSoon() }
      else {
        fail(error)
        const known = (error as { quota?: AiQuota | null }).quota
        if (known) writeQuota(known); else refreshQuotaSoon()
      }
    } finally { if (abort.current === controller) abort.current = null }
  }

  const setPanelOpen = (next: boolean) => {
    setOpen(next)
    notifyOpenChange?.(next)
    if (next) { pinned.current = true; setBehind(false); void loadQuota() }
  }
  const onScroll = () => {
    const el = log.current!
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
    if (pinned.current) setBehind(false)
  }
  const jump = () => { const el = log.current!; el.scrollTop = el.scrollHeight; pinned.current = true; setBehind(false) }

  const last = turns.at(-1)
  const label = <><Sparkles className="size-4" aria-hidden />{t(hasText && !authenticated ? 'login' : 'open')}</>
  const opener = !hasText
    ? <Button type="button" variant="outline" aria-disabled="true" className={cn('w-full rounded-full opacity-60 sm:w-auto', touch)}>{label}</Button>
    : !authenticated
      ? <Button type="button" variant="outline" className={cn('w-full rounded-full border-primary-soft-border bg-primary-soft/60 text-accent-text hover:bg-primary-soft sm:w-auto', touch)} onClick={askLogin}>{label}</Button>
      : <Button
          type="button"
          variant={open ? 'default' : 'outline'}
          aria-expanded={open}
          className={cn(
            'w-full rounded-full sm:w-auto',
            !open && 'border-primary-soft-border bg-primary-soft/60 text-accent-text hover:bg-primary-soft',
            touch,
          )}
          onClick={() => setPanelOpen(!open)}
        >{label}</Button>

  return <>
    <div className="flex w-full flex-col gap-1 sm:ml-auto sm:w-auto">{opener}{!hasText && <p className="text-xs text-muted-foreground">{t('noText')}</p>}</div>

    {open && (
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setPanelOpen(false) } }}
        className={cn(
          'tv-page-enter fixed inset-x-3 bottom-3 z-40 flex h-[min(75svh,560px)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:h-[min(640px,calc(100svh-5.25rem))] sm:transition-[width] sm:duration-200',
          wide ? 'sm:w-[460px] md:w-[520px]' : 'sm:w-[390px] lg:w-[410px]',
        )}
      >
        <header className="tv-hero-wash flex items-start justify-between gap-2 border-b border-border px-4 py-3.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text">
              <Sparkles className="size-4" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 id={titleId} className="truncate text-sm font-bold text-foreground">{t('title')}</h2>
              <p id={descId} className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{t('notice')}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={wide ? (language === 'vi' ? 'Thu gọn khung chat' : 'Compact chat width') : (language === 'vi' ? 'Mở rộng khung chat' : 'Expand chat width')}
              onClick={() => setWide(v => !v)}
              className="hidden rounded-full text-muted-foreground hover:text-foreground md:inline-flex"
            >
              {wide ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('close')}
              onClick={() => setPanelOpen(false)}
              className={cn('rounded-full text-muted-foreground hover:text-foreground', touch)}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        </header>

        <div ref={log} onScroll={onScroll} aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-background/45 p-4">
          {turns.length === 0
            ? <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 text-center text-sm text-muted-foreground">
                <span aria-hidden className="flex size-11 items-center justify-center rounded-2xl border border-primary-soft-border bg-primary-soft text-accent-text"><Sparkles className="size-5" /></span>
                <p className="max-w-xs text-xs leading-relaxed sm:text-sm">{t('empty')}</p>
              </div>
            : turns.map(turn => <div key={turn.id} className="flex flex-col gap-2.5">
              <p className="max-w-[88%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm border border-primary-soft-border bg-primary-soft/85 px-3.5 py-2 text-sm leading-relaxed text-foreground">{turn.question}</p>
              <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl rounded-tl-sm border border-border bg-card p-3.5 shadow-2xs dark:shadow-none">
                <span className="flex items-center gap-1.5 text-xs font-bold text-accent-text"><Sparkles className="size-3.5" aria-hidden />{t('ai')}</span>
                {turn.answer && <div className="min-w-0 overflow-x-auto text-sm leading-relaxed"><MarkdownContent content={turn.answer} language={language} /></div>}
                {turn.status === 'streaming' && <span aria-hidden className="inline-block h-4 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" />}
                {turn.cut && <p className="text-xs text-muted-foreground">{t('cut')}</p>}
                {turn.error && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-tone-rose-border bg-tone-rose-bg px-3 py-2 text-xs text-danger sm:text-sm">
                  <TriangleAlert className="size-4 shrink-0" aria-hidden /><span>{turn.error.text}</span>
                  {turn === last && turn.error.retry && <Button type="button" variant="outline" size="sm" className={cn('rounded-full', touch)} disabled={streaming || exhausted} onClick={() => void send(turn.question, turn.id)}><RefreshCw aria-hidden />{t('retry')}</Button>}
                  {turn.error.login && <Button type="button" variant="outline" size="sm" className={cn('rounded-full', touch)} onClick={askLogin}>{t('login')}</Button>}
                </div>}
              </div>
            </div>)}
        </div>
        {behind && <Button type="button" size="sm" variant="secondary" className={cn('mx-auto my-2 rounded-full', touch)} onClick={jump}><ArrowDown aria-hidden />{t('newMessages')}</Button>}

        <div className="flex flex-col gap-2 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {exhausted && <p className="flex items-center gap-1.5 text-xs font-medium text-danger sm:text-sm"><TriangleAlert className="size-4 shrink-0" aria-hidden />{t('quotaOut')}</p>}
          {quota === undefined ? <Skeleton className="h-4 w-36" /> : quota && <p className="text-xs text-muted-foreground">{t('quota', { remaining: quota.remaining, limit: quota.limit ?? '–' })}</p>}
          <form className="flex items-end gap-2" onSubmit={event => { event.preventDefault(); void send(text) }}>
            <Textarea ref={input} rows={1} value={text} disabled={exhausted} aria-label={t('question')} aria-invalid={count > MAX_QUESTION} placeholder={t('placeholder')} className="max-h-28 min-h-10 resize-none rounded-xl bg-background text-sm"
              onChange={event => { setText(event.target.value); setInputError(false) }}
              onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(text) } }} />
            {streaming
              ? <Button type="button" variant="outline" size="sm" className={cn('h-10 rounded-full px-3.5', touch)} onClick={() => abort.current?.abort()}><Square aria-hidden />{t('stop')}</Button>
              : <Button type="submit" size="sm" className={cn('h-10 rounded-full px-4', touch)} disabled={exhausted || count > MAX_QUESTION}><Send aria-hidden />{t('send')}</Button>}
          </form>
          {inputError && <p role="alert" className="text-xs text-danger sm:text-sm">{t('inputError')}</p>}
          {count >= SHOW_COUNT_FROM && <p className={cn('text-right text-xs tabular-nums', count > MAX_QUESTION ? 'text-danger' : 'text-muted-foreground')}>{t('count', { n: count })}</p>}
        </div>
      </section>
    )}
  </>
}
