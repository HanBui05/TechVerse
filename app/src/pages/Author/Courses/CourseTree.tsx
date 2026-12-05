import { useState } from 'react'
import { ArrowDown, ArrowUp, BookOpen, FileText, MoreHorizontal, Pencil, Play, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { courseText } from '../../../data/courseI18n'
import type { AuthorCourse } from '../../../types/courses'
import type { Language } from '../../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
export type Selection = { kind: 'course' } | { kind: 'newChapter' } | { kind: 'chapter'; id: string } | { kind: 'lesson'; id: string } | { kind: 'newLesson'; chapterId: string }
export const sameSelection = (a: Selection, b: Selection) => a.kind === b.kind && ('id' in a ? a.id === (b as { id: string }).id : 'chapterId' in a ? a.chapterId === (b as { chapterId: string }).chapterId : true)

type Props = {
  language: Language; course: AuthorCourse; selected: Selection; locked: boolean
  onSelect: (selection: Selection) => void
  onMove: (kind: 'chapter' | 'lesson', id: string, direction: -1 | 1) => void
  onDelete: (kind: 'chapter' | 'lesson', id: string, name: string) => void
}

function ItemMenu({ label, items, disabled }: { label: string; disabled: boolean; items: { key: string; label: string; icon: typeof Pencil; run: () => void; danger?: boolean; off?: boolean }[] }) {
  const [open, setOpen] = useState(false)
  const item = `flex min-h-9 w-full items-center gap-2 rounded-md border-0 bg-transparent px-3 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted disabled:opacity-50 ${touch}`
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" disabled={disabled} aria-label={label} className={`size-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground ${touch}`}><MoreHorizontal className="size-4" /></Button></PopoverTrigger>
    <PopoverContent align="end" className="w-44 rounded-xl p-1.5 shadow-lg">
      <div role="menu" aria-label={label} className="flex flex-col gap-0.5">
        {items.map(({ key, label: text, icon: Icon, run, danger, off }) => <button key={key} type="button" role="menuitem" disabled={off} className={`${item} ${danger ? 'text-danger' : ''}`} onClick={() => { setOpen(false); run() }}><Icon aria-hidden className="size-4" />{text}</button>)}
      </div>
    </PopoverContent>
  </Popover>
}

/** Curriculum tree: select an item, reorder with Up/Down (keyboard friendly, no drag), add and delete. `locked` freezes it while a write is in flight. */
export function CourseTree({ language, course, selected, locked, onSelect, onMove, onDelete }: Props) {
  const t = courseText(language)
  const live = course.publishedVersion
  const liveChapters = new Set(live?.chapters.map(c => c.id))
  const liveLessons = new Set(live?.chapters.flatMap(c => c.lessons.map(l => l.id)))
  const lessons = course.chapters.reduce((n, c) => n + c.lessons.length, 0)
  const row = (active: boolean) => `relative flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-2 text-left text-sm transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-ring before:pointer-events-none before:absolute before:top-1/2 before:left-0 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-r-full before:bg-primary before:transition-all before:duration-250 ${touch} ${active ? 'before:scale-y-100 before:opacity-100 bg-primary-soft font-semibold text-accent-text ring-1 ring-inset ring-primary-soft-border shadow-[0_2px_10px_-4px_color-mix(in_srgb,var(--primary)_35%,transparent)]' : 'before:scale-y-0 before:opacity-0 bg-transparent text-foreground/90 hover:translate-x-0.5 hover:bg-muted/70'}`
  return <nav aria-label={t('structure')} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
    <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/25 px-4 py-3">
      <span className="text-xs font-bold uppercase tracking-[.05em] text-foreground">{t('structure')}</span>
      <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">{t('counts', { c: course.chapters.length, l: lessons })}</span>
    </div>
    <div className="flex flex-col gap-3 p-3">
      <button type="button" aria-current={selected.kind === 'course' ? 'true' : undefined} className={`${row(selected.kind === 'course')} w-full flex-none px-3 py-2.5`} onClick={() => onSelect({ kind: 'course' })}>
        <BookOpen aria-hidden className="size-4 shrink-0 text-accent-text" />
        <span className="min-w-0 flex-1 truncate">{t('courseInfo')}</span>
      </button>

      {course.chapters.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-3.5 py-4 text-center">
          <p className="text-xs font-medium text-foreground">{language === 'vi' ? 'Chưa có chương nào' : 'No chapters yet'}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{language === 'vi' ? 'Tạo chương đầu tiên để bắt đầu thêm các bài học.' : 'Create your first chapter to start adding lessons.'}</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 border-t border-border/80 p-0 pt-3">
          {course.chapters.map((chapter, ci) => {
            const chapterActive = selected.kind === 'chapter' && selected.id === chapter.id
            return <li key={chapter.id} className="flex flex-col gap-1.5 rounded-xl border border-border/75 bg-muted/15 p-1.5">
              <div className="flex items-center gap-1">
                <button type="button" aria-current={chapterActive ? 'true' : undefined} className={row(chapterActive)} onClick={() => onSelect({ kind: 'chapter', id: chapter.id })}>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="mr-1.5 inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[.04em] text-muted-foreground">{t('chapterN', { n: ci + 1 })}</span>
                    <span className="font-semibold">{chapter.title}</span>
                  </span>
                  {chapter.lessons.length === 0 && <Badge tone="amber" className="shrink-0 text-[10px]">{language === 'vi' ? 'Trống' : 'Empty'}</Badge>}
                  {live && !liveChapters.has(chapter.id) && <Badge tone="amber">{t('newBadge')}</Badge>}
                </button>
                <ItemMenu label={t('itemMenu', { name: chapter.title })} disabled={locked} items={[
                  { key: 'rename', label: t('rename'), icon: Pencil, run: () => onSelect({ kind: 'chapter', id: chapter.id }) },
                  { key: 'up', label: t('up'), icon: ArrowUp, run: () => onMove('chapter', chapter.id, -1), off: ci === 0 },
                  { key: 'down', label: t('down'), icon: ArrowDown, run: () => onMove('chapter', chapter.id, 1), off: ci === course.chapters.length - 1 },
                  { key: 'delete', label: t('remove'), icon: Trash2, run: () => onDelete('chapter', chapter.id, chapter.title), danger: true },
                ]} />
              </div>
              <ul className="m-0 ml-2 flex list-none flex-col gap-0.5 border-l-2 border-border/70 p-0 pl-2.5">
                {chapter.lessons.map((lesson, li) => {
                  const active = selected.kind === 'lesson' && selected.id === lesson.id
                  return <li key={lesson.id} className="flex items-center gap-1">
                    <button type="button" aria-current={active ? 'true' : undefined} className={row(active)} onClick={() => onSelect({ kind: 'lesson', id: lesson.id })}>
                      {lesson.hasVideo ? <Play aria-hidden className="size-3.5 shrink-0 text-accent-text" /> : <FileText aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />}
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{lesson.title}</span>
                      {lesson.preview && <Badge tone="green">{t('previewBadge')}</Badge>}
                      {lesson.aiAssisted && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-primary-soft-border bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-text"><Sparkles aria-hidden className="size-2.5" />{t('aiBadge')}</span>}
                      {live && !liveLessons.has(lesson.id) && <Badge tone="amber">{t('newBadge')}</Badge>}
                    </button>
                    <ItemMenu label={t('itemMenu', { name: lesson.title })} disabled={locked} items={[
                      { key: 'up', label: t('up'), icon: ArrowUp, run: () => onMove('lesson', lesson.id, -1), off: li === 0 },
                      { key: 'down', label: t('down'), icon: ArrowDown, run: () => onMove('lesson', lesson.id, 1), off: li === chapter.lessons.length - 1 },
                      { key: 'delete', label: t('remove'), icon: Trash2, run: () => onDelete('lesson', lesson.id, lesson.title), danger: true },
                    ]} />
                  </li>
                })}
                <li className="pt-1">
                  <Button variant="ghost" size="sm" className={`h-8 w-full justify-start rounded-lg border border-dashed border-transparent text-xs text-muted-foreground hover:border-border hover:bg-card hover:text-foreground ${touch}`} disabled={locked} onClick={() => onSelect({ kind: 'newLesson', chapterId: chapter.id })}>
                    <Plus className="size-3.5" />{t('addLesson')}
                  </Button>
                </li>
              </ul>
            </li>
          })}
        </ul>
      )}
      <Button variant="outline" size="sm" className={`h-9 w-full justify-center rounded-xl border-dashed font-semibold ${touch}`} disabled={locked} onClick={() => onSelect({ kind: 'newChapter' })}><Plus className="size-4" />{t('addChapter')}</Button>
    </div>
  </nav>
}
