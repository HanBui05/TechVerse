import type { RefObject } from 'react'
import { Bold, Code, Code2, Heading2, Heading3, Italic, Link2, List, Quote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Language } from '../../types/preferences'

type Props = {
  language: Language
  textareaRef: RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (next: string) => void
  disabled?: boolean
}

type FormatAction = {
  key: string
  icon: typeof Bold
  label: { vi: string; en: string }
  kind: 'wrap' | 'line' | 'block' | 'link'
  prefix: string
  suffix?: string
  placeholder: { vi: string; en: string }
  dividerBefore?: boolean
}

const ACTIONS: FormatAction[] = [
  { key: 'h2', icon: Heading2, label: { vi: 'Tiêu đề mục (H2)', en: 'Heading 2' }, kind: 'line', prefix: '## ', placeholder: { vi: 'Tiêu đề mục', en: 'Section heading' } },
  { key: 'h3', icon: Heading3, label: { vi: 'Tiêu đề phụ (H3)', en: 'Heading 3' }, kind: 'line', prefix: '### ', placeholder: { vi: 'Tiêu đề phụ', en: 'Subheading' } },
  { key: 'bold', icon: Bold, label: { vi: 'In đậm', en: 'Bold' }, kind: 'wrap', prefix: '**', suffix: '**', placeholder: { vi: 'văn bản đậm', en: 'bold text' }, dividerBefore: true },
  { key: 'italic', icon: Italic, label: { vi: 'In nghiêng', en: 'Italic' }, kind: 'wrap', prefix: '*', suffix: '*', placeholder: { vi: 'văn bản nghiêng', en: 'italic text' } },
  { key: 'code', icon: Code, label: { vi: 'Mã nội dòng', en: 'Inline code' }, kind: 'wrap', prefix: '`', suffix: '`', placeholder: { vi: 'code', en: 'code' } },
  { key: 'codeblock', icon: Code2, label: { vi: 'Khối mã nguồn', en: 'Code block' }, kind: 'block', prefix: '```java\n', suffix: '\n```', placeholder: { vi: '// viết mã tại đây', en: '// write code here' }, dividerBefore: true },
  { key: 'list', icon: List, label: { vi: 'Danh sách gạch đầu dòng', en: 'Bullet list' }, kind: 'line', prefix: '- ', placeholder: { vi: 'Mục danh sách', en: 'List item' } },
  { key: 'quote', icon: Quote, label: { vi: 'Trích dẫn', en: 'Blockquote' }, kind: 'line', prefix: '> ', placeholder: { vi: 'Nội dung trích dẫn', en: 'Quoted text' } },
  { key: 'link', icon: Link2, label: { vi: 'Chèn liên kết', en: 'Insert link' }, kind: 'link', prefix: '[', suffix: '](https://)', placeholder: { vi: 'Tên liên kết', en: 'Link text' } },
]

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

/** Lightweight stats for the compose footer (never rendered inside preview regions). */
export function markdownStats(text: string): { words: number; chars: number } {
  const trimmed = text.trim()
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    chars: text.length,
  }
}

/** Ergonomic Markdown formatting toolbar shared by the article editor and course/lesson composers. */
export function MarkdownToolbar({ language, textareaRef, value, onChange, disabled = false }: Props) {
  const apply = (action: FormatAction) => {
    if (disabled) return
    const el = textareaRef.current
    const start = el ? el.selectionStart : value.length
    const end = el ? el.selectionEnd : value.length
    const selected = value.slice(start, end)
    const fallback = action.placeholder[language]
    let inserted = ''
    let selectStart = start
    let selectEnd = start

    if (action.kind === 'wrap') {
      const inner = selected || fallback
      inserted = `${action.prefix}${inner}${action.suffix ?? ''}`
      selectStart = start + action.prefix.length
      selectEnd = selectStart + inner.length
    } else if (action.kind === 'link') {
      const inner = selected || fallback
      inserted = `[${inner}](https://)`
      selectStart = selected ? start + inner.length + 3 : start + 1
      selectEnd = selected ? selectStart + 8 : selectStart + inner.length
    } else if (action.kind === 'block') {
      const needLead = start > 0 && value[start - 1] !== '\n' ? '\n' : ''
      const needTrail = end < value.length && value[end] !== '\n' ? '\n' : ''
      const inner = selected || fallback
      inserted = `${needLead}${action.prefix}${inner}${action.suffix ?? ''}${needTrail}`
      selectStart = start + needLead.length + action.prefix.length
      selectEnd = selectStart + inner.length
    } else {
      const needLead = start > 0 && value[start - 1] !== '\n' ? '\n' : ''
      if (selected) {
        const lines = selected.split('\n').map(line => `${action.prefix}${line}`).join('\n')
        inserted = `${needLead}${lines}`
        selectStart = start + needLead.length
        selectEnd = selectStart + lines.length
      } else {
        inserted = `${needLead}${action.prefix}${fallback}`
        selectStart = start + needLead.length + action.prefix.length
        selectEnd = selectStart + fallback.length
      }
    }

    const next = `${value.slice(0, start)}${inserted}${value.slice(end)}`
    onChange(next)
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(selectStart, selectEnd)
    })
  }

  return (
    <div
      role="toolbar"
      aria-label={language === 'vi' ? 'Định dạng Markdown' : 'Markdown formatting'}
      className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border/70 bg-muted/35 p-1"
    >
      {ACTIONS.map(action => {
        const Icon = action.icon
        const text = action.label[language]
        return (
          <span key={action.key} className="inline-flex items-center">
            {action.dividerBefore && <span aria-hidden className="mx-1 h-4 w-px bg-border/80" />}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={disabled}
              title={text}
              aria-label={text}
              className={`size-8 rounded-lg text-muted-foreground hover:bg-card hover:text-foreground ${touch}`}
              onClick={() => apply(action)}
            >
              <Icon className="size-4" aria-hidden />
            </Button>
          </span>
        )
      })}
    </div>
  )
}
