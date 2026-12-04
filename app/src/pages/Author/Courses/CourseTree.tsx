import { useState } from 'react'
import { AlignLeft, ArrowDown, ArrowUp, MoreHorizontal, Pencil, Play, Plus, Trash2 } from 'lucide-react'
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
    <PopoverTrigger asChild><Button variant="ghost" size="icon" disabled={disabled} aria-label={label} className={`size-8 shrink-0 rounded-lg ${touch}`}><MoreHorizontal /></Button></PopoverTrigger>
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
  const row = (active: boolean) => `flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${touch} ${active ? 'bg-primary-soft font-semibold text-accent-text ring-1 ring-inset ring-primary-soft-border' : 'bg-transparent text-foreground/90 hover:bg-muted/60'}`
  return <nav aria-label={t('structure')} className="flex flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
    <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/25 px-4 py-3">
      <span className="text-xs font-bold uppercase tracking-[.05em] text-muted-foreground">{t('structure')}</span>
      <span className="text-xs font-medium text-muted-foreground tabular-nums">{t('counts', { c: course.chapters.length, l: lessons })}</span>
    </div>
    <div className="flex flex-col gap-3 px-3 pb-3">
      <button type="button" aria-current={selected.kind === 'course' ? 'true' : undefined} className={`${row(selected.kind === 'course')} w-full flex-none`} onClick={() => onSelect({ kind: 'course' })}>{t('courseInfo')}</button>
      <ul className="m-0 flex list-none flex-col gap-3 border-t border-border p-0 pt-3">
        {course.chapters.map((chapter, ci) => <li key={chapter.id} className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <button type="button" aria-current={selected.kind === 'chapter' && selected.id === chapter.id ? 'true' : undefined} className={row(selected.kind === 'chapter' && selected.id === chapter.id)} onClick={() => onSelect({ kind: 'chapter', id: chapter.id })}>
              <span className="min-w-0 [overflow-wrap:anywhere]"><span className="mr-1.5 text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground">{t('chapterN', { n: ci + 1 })}</span>{chapter.title}</span>
              {live && !liveChapters.has(chapter.id) && <Badge tone="amber">{t('newBadge')}</Badge>}
            </button>
            <ItemMenu label={t('itemMenu', { name: chapter.title })} disabled={locked} items={[
              { key: 'rename', label: t('rename'), icon: Pencil, run: () => onSelect({ kind: 'chapter', id: chapter.id }) },
              { key: 'up', label: t('up'), icon: ArrowUp, run: () => onMove('chapter', chapter.id, -1), off: ci === 0 },
              { key: 'down', label: t('down'), icon: ArrowDown, run: () => onMove('chapter', chapter.id, 1), off: ci === course.chapters.length - 1 },
              { key: 'delete', label: t('remove'), icon: Trash2, run: () => onDelete('chapter', chapter.id, chapter.title), danger: true },
            ]} />
          </div>
          <ul className="m-0 flex list-none flex-col gap-0.5 border-l border-border/70 p-0 pl-3 ml-2">
            {chapter.lessons.map((lesson, li) => {
              const active = selected.kind === 'lesson' && selected.id === lesson.id
              return <li key={lesson.id} className="flex items-center gap-1">
                <button type="button" aria-current={active ? 'true' : undefined} className={row(active)} onClick={() => onSelect({ kind: 'lesson', id: lesson.id })}>
                  {lesson.hasVideo ? <Play aria-hidden className="size-3.5 shrink-0 text-accent-text" /> : <AlignLeft aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />}
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{lesson.title}</span>
                  {lesson.preview && <Badge tone="green">{t('previewBadge')}</Badge>}
                  {lesson.aiAssisted && <Badge tone="blue"><span aria-hidden>✦</span>{t('aiBadge')}</Badge>}
                  {live && !liveLessons.has(lesson.id) && <Badge tone="amber">{t('newBadge')}</Badge>}
                </button>
                <ItemMenu label={t('itemMenu', { name: lesson.title })} disabled={locked} items={[
                  { key: 'up', label: t('up'), icon: ArrowUp, run: () => onMove('lesson', lesson.id, -1), off: li === 0 },
                  { key: 'down', label: t('down'), icon: ArrowDown, run: () => onMove('lesson', lesson.id, 1), off: li === chapter.lessons.length - 1 },
                  { key: 'delete', label: t('remove'), icon: Trash2, run: () => onDelete('lesson', lesson.id, lesson.title), danger: true },
                ]} />
              </li>
            })}
            <li className="pt-1"><Button variant="ghost" size="sm" className={`h-8 justify-start rounded-lg text-xs text-muted-foreground hover:text-foreground ${touch}`} disabled={locked} onClick={() => onSelect({ kind: 'newLesson', chapterId: chapter.id })}><Plus />{t('addLesson')}</Button></li>
          </ul>
        </li>)}
      </ul>
      <Button variant="outline" size="sm" className={`self-start rounded-full ${touch}`} disabled={locked} onClick={() => onSelect({ kind: 'newChapter' })}><Plus />{t('addChapter')}</Button>
    </div>
  </nav>
}
