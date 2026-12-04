import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, Gauge, Keyboard, Layers, ListChecks, Lock, Play, RefreshCw, Sparkles, User } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { MarkdownContent } from '../../components/MarkdownContent'
import { difficultyLabel, practiceErrorKind, practiceErrorText, practiceText, typeLabel } from '../../data/exerciseI18n'
import { practice } from '../../services/exerciseService'
import { touch } from '../Courses/courseParts'
import { DIFFICULTY_TONE, lastAttemptLine } from './PracticeListPage'
import type { PracticeSet } from '../../types/exercises'
import type { Language } from '../../types/preferences'

/** Set introduction (wireframe 6b): no questions here, only whether and how the viewer may start. Open to Guests. */
export function PracticeIntroPage({ language = 'vi', authenticated = false }: { language?: Language; authenticated?: boolean }) {
  const { id = '' } = useParams()
  const t = practiceText(language)
  const navigate = useNavigate()
  const [set, setSet] = useState<PracticeSet | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'error'>('loading')
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)
  useEffect(() => {
    let live = true
    setState('loading')
    practice.detail(id).then(result => { if (live) { setSet(result); setState('ready') } }, e => {
      if (!live) return
      setState(practiceErrorKind(e) === 'gone' ? 'gone' : 'error'); setError(practiceErrorText(e, language, t('loadError')))
    })
    return () => { live = false }
  }, [id, run, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: ReactNode) => <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 pb-28 sm:px-6 lg:px-8">{body}</main>
  if (state === 'loading') return frame(<div role="status" aria-label={t('loading')} className="flex flex-col gap-4"><Skeleton className="h-52 w-full rounded-2xl" /><Skeleton className="h-32 w-full rounded-2xl" /></div>)
  if (state === 'gone') return frame(<div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center"><p className="text-base font-bold">{t('gone')}</p><Button asChild variant="outline" className={cn('rounded-full', touch)}><Link to="/practice">{t('toList')}</Link></Button></div>)
  if (state === 'error' || !set) return frame(<div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-tone-rose-bg px-4 py-3 text-sm text-danger"><span>{error}</span><Button type="button" variant="outline" size="sm" className={touch} onClick={() => setRun(r => r + 1)}><RefreshCw aria-hidden />{t('retry')}</Button></div>)

  const isCard = set.type === 'FLASHCARD'
  const TypeIcon = isCard ? Layers : ListChecks
  const reason = set.viewer?.reason
  const canAttempt = set.viewer?.canAttempt === true
  const cta = 'rounded-full px-7 max-sm:h-11 max-sm:w-full'
  const lastTone = !set.lastAttempt ? 'slate' : set.lastAttempt.percent >= 80 ? 'green' : set.lastAttempt.percent >= 50 ? 'amber' : 'rose'

  const tips = isCard
    ? (language === 'vi'
        ? [
            { icon: Keyboard, title: 'Phím tắt nhanh', desc: 'Nhấn Space hoặc chạm vào thẻ để lật mặt trước và mặt sau.' },
            { icon: CheckCircle2, title: 'Tự đánh giá ghi nhớ', desc: 'Đánh dấu Đã nhớ hoặc Chưa nhớ sau mỗi thẻ để tổng hợp thẻ cần ôn lại.' },
            { icon: Sparkles, title: 'Lưu lịch sử học tập', desc: 'Xem lại danh sách thẻ chưa nhớ kèm giải thích chi tiết ngay sau khi xong.' },
          ]
        : [
            { icon: Keyboard, title: 'Quick shortcuts', desc: 'Press Space or tap the card to flip between front and back.' },
            { icon: CheckCircle2, title: 'Self-check recall', desc: 'Mark Remembered or Not yet after each card to focus your review.' },
            { icon: Sparkles, title: 'Saved attempt history', desc: 'Review missed cards and explanations immediately after completion.' },
          ])
    : (language === 'vi'
        ? [
            { icon: Keyboard, title: 'Điều hướng bằng phím tắt', desc: 'Dùng phím số 1–4 để chọn đáp án và mũi tên ← → để chuyển câu nhanh.' },
            { icon: CheckCircle2, title: 'Không giới hạn thời gian', desc: 'Tự do suy nghĩ, bỏ chọn hoặc quay lại câu trước bất kỳ lúc nào trước khi nộp.' },
            { icon: Sparkles, title: 'Chấm điểm & giải thích ngay', desc: 'Sau khi nộp bài, xem chi tiết từng câu đúng/sai kèm giải thích từ tác giả.' },
          ]
        : [
            { icon: Keyboard, title: 'Keyboard navigation', desc: 'Use number keys 1–4 to pick options and ← → arrows to move between questions.' },
            { icon: CheckCircle2, title: 'Self-paced practice', desc: 'Review or clear any selection freely before submitting your attempt.' },
            { icon: Sparkles, title: 'Instant grading', desc: 'Get your score breakdown and author explanations right after submission.' },
          ])

  return <main className="tw-page flex min-w-0 flex-1 flex-col pb-28 sm:pb-12">
    <section className="tv-hero-wash w-full border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/practice" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden />{t('back')}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-soft-border bg-primary-soft px-3 py-1 text-xs font-semibold text-accent-text">
              <TypeIcon className="size-3.5" aria-hidden />{typeLabel[set.type][language]}
            </span>
            <Badge tone={DIFFICULTY_TONE[set.difficulty]} className="rounded-full px-3 py-1 text-xs font-semibold">{difficultyLabel[set.difficulty][language]}</Badge>
            <Badge variant="secondary" className="rounded-full border border-border bg-card/80 px-3 py-1 text-xs font-medium text-foreground">{set.topic.name}</Badge>
          </div>
        </div>

        <header className="flex flex-col gap-4">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-4xl [overflow-wrap:anywhere]">{set.title}</h1>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/85 px-3.5 py-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><TypeIcon className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t('type')}</p>
                <p className="truncate text-sm font-bold text-foreground">{typeLabel[set.type][language]}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/85 px-3.5 py-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><Gauge className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t('difficulty')}</p>
                <p className="truncate text-sm font-bold text-foreground">{difficultyLabel[set.difficulty][language]}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/85 px-3.5 py-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><BookOpen className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{language === 'vi' ? 'Quy mô' : 'Size'}</p>
                <p className="truncate text-sm font-bold text-foreground">{t(isCard ? 'cards' : 'questions', { n: set.questionCount })}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card/85 px-3.5 py-3">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><User className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{language === 'vi' ? 'Tác giả' : 'Author'}</p>
                <p className="truncate text-sm font-bold text-foreground">{set.author.fullName}</p>
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-col gap-2 pt-1 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:border-t max-sm:border-border max-sm:bg-background/95 max-sm:p-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:backdrop-blur-md sm:flex-row sm:items-center sm:gap-4">
          {canAttempt
            ? <Button asChild size="lg" className={cn(touch, cta)}><Link to={`/practice/${set.id}/attempt`}><Play aria-hidden />{t('start')}</Link></Button>
            : reason === 'LOGIN_REQUIRED' || !authenticated
              ? <Button type="button" size="lg" className={cn(touch, cta)} onClick={() => navigate('/login', { state: { returnTo: `/practice/${set.id}` } })}>{t('signIn')}</Button>
              : <>
                  <Button type="button" size="lg" className={cn(touch, cta)} disabled><Lock aria-hidden />{t('start')}</Button>
                  {reason === 'OWNER' && <p className="text-sm text-muted-foreground">{t('owner')}</p>}
                </>}
        </div>
      </div>
    </section>

    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {authenticated && set.lastAttempt && <Card className="flex-row flex-wrap items-center justify-between gap-4 rounded-2xl border-border bg-card p-5 shadow-2xs sm:px-6 dark:shadow-none">
        <div className="flex min-w-0 items-center gap-3.5">
          <Badge tone={lastTone} className="rounded-xl px-3 py-1.5 text-sm font-extrabold tabular-nums">{set.lastAttempt.percent}%</Badge>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('last')}</p>
            <p className="truncate text-sm font-semibold text-foreground">{lastAttemptLine(set.lastAttempt, language).replace(/^[^:]+:\s*/, '')}</p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm" className={cn('rounded-full px-4', touch)}><Link to={`/me/practice/${set.lastAttempt.id}`}>{t('viewAttempt')}</Link></Button>
      </Card>}

      {set.description && <Card className="gap-4 rounded-2xl border-border bg-card p-6 shadow-2xs sm:p-8 dark:shadow-none">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{language === 'vi' ? 'Giới thiệu bộ bài tập' : 'About this set'}</h2>
        <div className="text-sm leading-relaxed sm:text-base"><MarkdownContent content={set.description} language={language} /></div>
      </Card>}

      <section aria-label={language === 'vi' ? 'Lưu ý luyện tập' : 'Practice guide'} className="grid gap-4 sm:grid-cols-3">
        {tips.map(tip => {
          const Icon = tip.icon
          return <Card key={tip.title} className="gap-2.5 rounded-2xl border-border bg-card p-5 shadow-2xs dark:shadow-none">
            <span aria-hidden className="flex size-9 items-center justify-center rounded-xl border border-primary-soft-border bg-primary-soft text-accent-text"><Icon className="size-4" /></span>
            <h2 className="text-sm font-bold text-foreground">{tip.title}</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">{tip.desc}</p>
          </Card>
        })}
      </section>
    </div>
  </main>
}
