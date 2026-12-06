import { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Code2, Cpu, Dumbbell, GraduationCap, Layers, MessageSquareQuote, Terminal, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toneFor } from '@/lib/utils'
import { HeroFloatIcon, SectionHeading } from '../../components/layout/PageHero'
import { CourseCard, CourseCover, LEVEL_TONE, PriceChip } from '../Courses/courseParts'
import { TopicIcon } from '../Admin/topicIcons'
import { readerCourseText } from '../../data/courseI18n'
import { difficultyLabel, practiceText, typeLabel } from '../../data/exerciseI18n'
import { learnerInterviewText } from '../../data/interviewI18n'
import { publicCourses } from '../../services/courseService'
import { publicInterviews } from '../../services/interviewService'
import { practice } from '../../services/exerciseService'
import type { Translation } from '../../data/i18n'
import type { PublicCourseSummary } from '../../types/courses'
import type { ExerciseDifficulty, PracticeSet } from '../../types/exercises'
import type { InterviewTopicOverview } from '../../types/interview'
import type { Language } from '../../types/preferences'

const DIFFICULTY_TONE: Record<ExerciseDifficulty, 'green' | 'amber' | 'rose'> = { EASY: 'green', MEDIUM: 'amber', HARD: 'rose' }

// Tones come from the shared toneFor so a tag has the same color here and on article pages.
const techTags = ['Git & GitHub', 'Spring Boot', 'Docker', 'Artificial Intelligence', 'Backend Development']

export function HomePage({ t, language }: { t: Translation; language?: Language }) {
  const en = language ? language === 'en' : t.explore === 'Explore courses'
  const lang: Language = en ? 'en' : 'vi'
  const ct = readerCourseText(lang)
  const pt = practiceText(lang)
  const it = learnerInterviewText(lang)

  const [courses, setCourses] = useState<PublicCourseSummary[]>([])
  const [topics, setTopics] = useState<InterviewTopicOverview[]>([])
  const [sets, setSets] = useState<PracticeSet[]>([])
  const [slide, setSlide] = useState(0)
  const [coursesLoaded, setCoursesLoaded] = useState(false)

  useEffect(() => {
    let live = true
    publicCourses.list({ topicId: '', tagId: '', level: '', keyword: '', sort: 'NEWEST', page: 0 })
      .then(res => { if (live) setCourses(res.content.slice(0, 6)) })
      .catch(() => {})
      .finally(() => { if (live) setCoursesLoaded(true) })
    publicInterviews.topics()
      .then(res => { if (live) setTopics(res.slice(0, 6)) })
      .catch(() => {})
    practice.list({ topicId: '', difficulty: '', type: '', keyword: '', page: 0 })
      .then(res => { if (live) setSets(res.content.slice(0, 3)) })
      .catch(() => {})
    return () => { live = false }
  }, [])

  const featured = courses.length > 0 ? courses[slide % courses.length] : null

  return (
    <main className="tw-page flex min-h-svh flex-col">
      {/* Band 1: Full-bleed White + Soft Warm Orange Hero (Dark: Neutral Dark Gray) */}
      <section className="tv-hero-wash relative w-full overflow-hidden border-b border-border">
        <span aria-hidden className="tv-float pointer-events-none absolute top-10 left-5 hidden opacity-35 dark:opacity-25 2xl:flex">
          <HeroFloatIcon icon={Code2} />
        </span>
        <span aria-hidden className="tv-float-alt pointer-events-none absolute bottom-12 right-5 hidden opacity-35 dark:opacity-25 2xl:flex">
          <HeroFloatIcon icon={Terminal} />
        </span>

        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="tv-cascade flex flex-col items-start gap-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-soft-border bg-primary-soft px-3.5 py-1 text-xs font-semibold text-accent-text">
              <GraduationCap className="size-3.5" aria-hidden />
              {t.welcome}
            </span>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:leading-[1.12]">
              {t.heroTitle}{' '}
              <span className="relative inline-block text-accent-text">
                TechVerse
                <svg
                  aria-hidden
                  viewBox="0 0 210 14"
                  fill="none"
                  className="pointer-events-none absolute -bottom-2 left-0 w-full text-accent-text/75"
                >
                  <path d="M3 10.5C52 3.5 148 2 207 9.5" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t.heroDescription}
            </p>

            <div className="grid w-full max-w-xl grid-cols-3 gap-3 pt-1">
              <div className="flex items-center gap-2.5 text-xs font-medium text-foreground sm:text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><BookOpen className="size-4" aria-hidden /></span>
                <span>{en ? 'Structured learning' : 'Học bài bản'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-medium text-foreground sm:text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><Dumbbell className="size-4" aria-hidden /></span>
                <span>{en ? 'Hands-on drills' : 'Luyện thực chiến'}</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-medium text-foreground sm:text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-text"><Users className="size-4" aria-hidden /></span>
                <span>{en ? 'Dev Q&A forum' : 'Hỏi đáp dev'}</span>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center gap-3 pt-2">
              <Button asChild size="lg" className="rounded-full px-6 font-semibold max-sm:w-full">
                <Link to="/courses">{t.explore} <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-6 font-semibold max-sm:w-full">
                <Link to="/interview">{t.interview} <ArrowRight /></Link>
              </Button>
            </div>

            <ul className="m-0 flex list-none flex-wrap gap-2 pt-2 p-0">
              {techTags.map(label => (
                <li key={label}>
                  <Badge tone={toneFor(label)} className="gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
                    <span aria-hidden className="size-1.5 rounded-full bg-current" />
                    {label}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>

          {/* Right column: Real live course carousel (or clean quick-launch paths before data loads) */}
          <div className="tv-rise-late lg:col-span-5">
            {featured ? (
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-md transition-all duration-200 dark:shadow-none">
                <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-muted">
                  <CourseCover course={featured} />
                  {courses.length > 1 && (
                    <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={en ? 'Previous course' : 'Khóa học trước'}
                        onClick={() => setSlide(s => (s - 1 + courses.length) % courses.length)}
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card/90 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        <ChevronLeft className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label={en ? 'Next course' : 'Khóa học tiếp theo'}
                        onClick={() => setSlide(s => (s + 1) % courses.length)}
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card/90 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        <ChevronRight className="size-4" aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={LEVEL_TONE[featured.level]}>{ct(featured.level)}</Badge>
                    <PriceChip amount={featured.priceAmount} language={lang} />
                  </div>
                  <h2 className="line-clamp-2 text-lg font-bold text-foreground">{featured.title}</h2>
                  {featured.summary && <p className="line-clamp-2 text-sm text-muted-foreground">{featured.summary}</p>}
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="truncate text-xs font-medium text-muted-foreground">{featured.author.fullName}</span>
                    <Link
                      to={`/courses/${featured.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                    >
                      {ct('viewCourse')} <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              </div>
            ) : !coursesLoaded ? (
              // Same shape as the course card, so the slot does not swap content once the list answers.
              <div aria-busy="true" aria-label={en ? 'Loading courses' : 'Đang tải khóa học'} className="overflow-hidden rounded-2xl border border-border bg-card shadow-md dark:shadow-none">
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex justify-between"><Skeleton className="h-5 w-16 rounded-full" /><Skeleton className="h-5 w-16 rounded-full" /></div>
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </div>
            ) : (
              <div className="grid gap-3">
                {[
                  { to: '/courses', icon: GraduationCap, title: en ? 'Structured Courses' : 'Khóa học có lộ trình', desc: en ? 'Chapter-by-chapter lessons with progress tracking and AI tutor.' : 'Chương bài rõ ràng, lưu tiến độ từng bài và có gia sư AI đi kèm.' },
                  { to: '/interview', icon: MessageSquareQuote, title: en ? 'Interview Prep' : 'Ôn tập Phỏng vấn', desc: en ? 'Topic-based questions, sample answers and AI answer review.' : 'Luyện theo chủ đề, gợi ý, đáp án mẫu và AI nhận xét câu trả lời.' },
                  { to: '/practice', icon: Dumbbell, title: en ? 'Practice & Flashcards' : 'Luyện tập & Flashcard', desc: en ? 'Timed multiple-choice drills and active recall flashcards.' : 'Trắc nghiệm chấm điểm ngay kèm giải thích và thẻ ghi nhớ nhanh.' },
                  { to: '/forum', icon: Cpu, title: en ? 'Engineering Q&A' : 'Diễn đàn Hỏi đáp', desc: en ? 'Ask practical engineering questions and vote on best answers.' : 'Đặt câu hỏi kỹ thuật thực tế và chọn lời giải hữu ích nhất.' },
                ].map(({ to, icon: Icon, title, desc }) => (
                  <Link
                    key={to}
                    to={to}
                    className="group flex items-start gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:shadow-none"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-accent-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-bold text-foreground group-hover:text-accent-text">{title}</span>
                      <span className="text-xs leading-relaxed text-muted-foreground">{desc}</span>
                    </div>
                    <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text" aria-hidden />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Band 2 (Canvas #f7f7f9 Light / #0b0b0e Dark): Real Courses */}
      {courses.length > 0 && (
        <section className="tv-band w-full border-b border-border bg-background py-12 sm:py-16">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
            <SectionHeading
              title={en ? 'Latest Courses' : 'Khóa học mới nhất'}
              subtitle={en ? 'Hands-on courses crafted by engineers with chapters, videos and AI tutor.' : 'Lộ trình học thực chiến có chương bài, tiến độ và trợ lý AI theo từng bài.'}
              actionTo="/courses"
              actionLabel={en ? 'All courses' : 'Xem tất cả khóa học'}
            />
            <div className="tv-stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 3).map(course => (
                <CourseCard key={course.id} course={course} language={lang} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Band 3 (Alternating Surface #ffffff Light / #16161a Dark): Real Interview Topics */}
      {topics.length > 0 && (
        <section className="tv-band w-full border-b border-border bg-card py-12 sm:py-16">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
            <SectionHeading
              title={en ? 'Interview Topics' : 'Ôn tập theo Chủ đề'}
              subtitle={en ? 'Sharpen backend and frontend fundamentals with curated interview questions.' : 'Hệ thống câu hỏi phỏng vấn phân theo chủ đề và cấp độ, có AI chấm câu trả lời.'}
              actionTo="/interview"
              actionLabel={en ? 'All topics' : 'Xem tất cả chủ đề'}
            />
            <div className="tv-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map(topic => (
                <Link
                  key={topic.id}
                  to={`/interview/topics/${topic.id}`}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-background p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:bg-background/80 dark:shadow-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <TopicIcon icon={topic.icon} name={topic.name} className="size-12" />
                    <div className="text-right">
                      <span className="block text-2xl font-extrabold leading-none text-accent-text tabular-nums">{topic.total}</span>
                      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{it('statQuestions')}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-base font-bold text-foreground transition-colors group-hover:text-accent-text">{topic.name}</h3>
                    {topic.description && <p className="line-clamp-2 text-sm text-muted-foreground">{topic.description}</p>}
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-accent-text">
                    <span>{it('viewTopic')}</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Band 4 (Canvas #f7f7f9 Light / #0b0b0e Dark): Real Practice Sets */}
      {sets.length > 0 && (
        <section className="tv-band w-full bg-background py-12 sm:py-16">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
            <SectionHeading
              title={en ? 'Quick Practice Drills' : 'Bộ luyện tập thực hành'}
              subtitle={en ? 'Test your recall with instant-graded quizzes and active-recall flashcards.' : 'Trắc nghiệm chấm điểm tức thì kèm giải thích chi tiết và thẻ lật ghi nhớ.'}
              actionTo="/practice"
              actionLabel={en ? 'All practice sets' : 'Xem tất cả bài tập'}
            />
            <div className="tv-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sets.map(set => (
                <Link
                  key={set.id}
                  to={`/practice/${set.id}`}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:shadow-none"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="font-medium text-muted-foreground">
                        {set.type === 'FLASHCARD' ? <Layers className="size-3" aria-hidden /> : <CheckCircle2 className="size-3" aria-hidden />}
                        {typeLabel[set.type][lang]}
                      </Badge>
                      <Badge tone={DIFFICULTY_TONE[set.difficulty]}>{difficultyLabel[set.difficulty][lang]}</Badge>
                    </div>
                    <h3 className="line-clamp-2 text-base font-bold text-foreground transition-colors group-hover:text-accent-text">{set.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {pt(set.type === 'FLASHCARD' ? 'cards' : 'questions', { n: set.questionCount })} · {set.topic.name}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-accent-text">
                    <span className="truncate font-normal text-muted-foreground">{set.author.fullName}</span>
                    <span className="inline-flex shrink-0 items-center gap-1">{en ? 'Start' : 'Luyện ngay'} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
