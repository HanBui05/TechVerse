import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Hash } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { vnd } from '../../services/courseService'
import { UserAvatar } from '../../components/UserAvatar'
import { topicIcon } from '../../components/articles/ArticleCard'
import { readerCourseText } from '../../data/courseI18n'
import { formatDate } from '../Author/AuthorBlogsPage'
import type { CourseLevel, PublicCourseSummary } from '../../types/courses'
import type { Language } from '../../types/preferences'

export const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
export const LEVEL_TONE: Record<CourseLevel, 'green' | 'amber' | 'rose'> = { BEGINNER: 'green', INTERMEDIATE: 'amber', ADVANCED: 'rose' }

/** Accessible progress bar: the label carries the numbers, the bar is decoration for sighted users. */
export function ProgressBar({ percent, label, className }: { percent: number; label: string; className?: string }) {
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}>
    <div className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
  </div>
}

/** Free (green) or the live price (soft primary); the price is never taken from an order snapshot. */
export function PriceChip({ amount, language, className }: { amount: number; language: Language; className?: string }) {
  const t = readerCourseText(language)
  return amount === 0
    ? <Badge tone="green" className={cn('font-semibold', className)}>{t('free')}</Badge>
    : <Badge className={cn('border-primary-soft-border bg-primary-soft font-semibold text-accent-text tabular-nums', className)}>{vnd(amount, language)}</Badge>
}

/** Cover image, or a clean flat tile with the topic icon (same fallback as article cards). */
export function CourseCover({ course, className }: { course: Pick<PublicCourseSummary, 'coverImageUrl' | 'topic'>; className?: string }) {
  const Icon = topicIcon(course.topic.name)
  return course.coverImageUrl
    ? <img src={course.coverImageUrl} alt="" loading="lazy" className={cn('size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]', className)} />
    : <span className={cn('flex size-full flex-col items-center justify-center gap-2.5 bg-muted px-4 text-center', className)}>
        <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-card text-accent-text">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="max-w-[80%] truncate text-xs font-medium text-muted-foreground">{course.topic.name}</span>
      </span>
}

/** Catalog card: whole title is the link; level sits cleanly in card body so it never collides with cover artwork. */
export function CourseCard({ course, language }: { course: PublicCourseSummary; language: Language }) {
  const t = readerCourseText(language)
  const to = `/courses/${course.id}`
  const Icon = topicIcon(course.topic.name)
  const topicKey = course.topic.name.trim().toLowerCase()
  const uniqueTags = course.tags.filter(tag => tag.name.trim().toLowerCase() !== topicKey)
  const extra = uniqueTags.length - 3

  return <article className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:shadow-none">
    <Link to={to} tabIndex={-1} aria-hidden className="block aspect-[16/10] overflow-hidden border-b border-border bg-muted">
      <CourseCover course={course} />
    </Link>
    <div className="flex flex-1 flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge tone={LEVEL_TONE[course.level]} className="shrink-0 font-medium">{t(course.level)}</Badge>
          <span className="inline-flex min-w-0 items-center gap-1 text-xs font-medium text-muted-foreground">
            <Icon className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{course.topic.name}</span>
          </span>
        </div>
        <PriceChip amount={course.priceAmount} language={language} className="shrink-0" />
      </div>

      <h2 className="text-base font-bold leading-snug text-foreground">
        <Link to={to} className={cn('line-clamp-2 transition-colors group-hover:text-accent-text focus-visible:outline-2 focus-visible:outline-ring', touch)}>
          {course.title}
        </Link>
      </h2>

      {course.summary && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{course.summary}</p>}

      {uniqueTags.length > 0 && <ul className="flex flex-wrap gap-1.5">
        {uniqueTags.slice(0, 3).map(tag => <li key={tag.id}><Badge variant="secondary" className="font-normal text-muted-foreground"><Hash aria-hidden />{tag.name}</Badge></li>)}
        {extra > 0 && <li><Badge variant="outline" className="font-normal text-muted-foreground">{t('moreTags', { n: extra })}</Badge></li>}
      </ul>}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <CalendarDays className="size-3.5 shrink-0" aria-hidden />
        <time dateTime={course.updatedAt}>{t('updated', { date: formatDate(course.updatedAt, language) })}</time>
      </p>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3.5">
        <span className="flex min-w-0 items-center gap-2">
          <UserAvatar name={course.author.fullName} url={course.author.avatarUrl} className="size-6 text-[10px]" />
          <span className="truncate text-xs font-medium text-muted-foreground">{course.author.fullName}</span>
        </span>
        <Link to={to} aria-label={t('viewCourseOf', { title: course.title })}
          className={cn('inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-accent-text transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-ring', touch)}>
          {t('viewCourse')}<ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </div>
  </article>
}
