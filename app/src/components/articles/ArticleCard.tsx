import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, Braces, Clock3, Code2, Cpu, Database, Globe, Hash, Layers, Terminal, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '../UserAvatar'
import { ArticleSaveButton } from './ArticleSaveButton'
import { readerText, relativeDate } from '../../data/articleI18n'
import { TONE_TILE } from '../../pages/Author/AuthorBlogsPage'
import type { PublicArticleSummary } from '../../types/articles'
import type { Language } from '../../types/preferences'

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const ICONS: LucideIcon[] = [Code2, Database, Cpu, Globe, Layers, Terminal, Braces, Boxes]

/** Decorative icon for a topic: the same name always gets the same icon (like its `toneFor` color). */
export function topicIcon(name: string): LucideIcon {
  let hash = 7
  for (const char of name.trim().toLowerCase()) hash = (hash * 17 + char.charCodeAt(0)) >>> 0
  return ICONS[hash % ICONS.length]
}

/** Text color class of a tone (the tile classes already list it, so Tailwind sees it statically). */
export const toneText = (tone: keyof typeof TONE_TILE) => TONE_TILE[tone].split(' ').find(c => c.startsWith('text-'))

type CardProps = { article: PublicArticleSummary; from: string; language?: Language; canSave?: boolean; saveButton?: ReactNode }
/**
 * Reader grid card; `from` is the list URL the detail “Back to list” returns to. Shared with
 * `/me/saved-articles`, which passes its own `saveButton`. `canSave=false` (management accounts) renders no save control.
 */
export function ArticleCard({ article, from, language = 'vi', canSave = true, saveButton }: CardProps) {
  const t = readerText(language)
  const to = `/blogs/${article.id}`
  const state = { from }
  const Icon = topicIcon(article.topic.name)
  const topicKey = article.topic.name.trim().toLowerCase()
  const uniqueTags = article.tags.filter(tag => tag.name.trim().toLowerCase() !== topicKey)
  const extraTags = uniqueTags.length - 3

  return <article className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md dark:shadow-none">
    <Link to={to} state={state} tabIndex={-1} aria-hidden className="block aspect-[16/10] overflow-hidden border-b border-border bg-muted">
      {article.coverImageUrl
        ? <img src={article.coverImageUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        : <span className="flex size-full flex-col items-center justify-center gap-2.5 bg-muted px-4 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-card text-accent-text">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="max-w-[80%] truncate text-xs font-medium text-muted-foreground">{article.topic.name}</span>
          </span>}
    </Link>
    <div className="flex flex-1 flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="max-w-[60%] border-primary-soft-border bg-primary-soft font-medium text-accent-text">
          <Icon aria-hidden />
          <span className="truncate">{article.topic.name}</span>
        </Badge>
        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" aria-hidden />{t('minutes', { n: article.readingMinutes })}</span>
          <span aria-hidden>·</span>
          <time dateTime={article.publishedAt}>{relativeDate(article.publishedAt, language)}</time>
        </div>
      </div>

      <h2 className="text-base font-bold leading-snug text-foreground">
        <Link to={to} state={state} className="line-clamp-2 transition-colors pointer-coarse:min-h-11 group-hover:text-accent-text focus-visible:outline-2 focus-visible:outline-ring">
          {article.title}
        </Link>
      </h2>

      {article.summary && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{article.summary}</p>}

      {uniqueTags.length > 0 && <ul className="flex flex-wrap gap-1.5">
        {uniqueTags.slice(0, 3).map(tag => <li key={tag.id}><Badge variant="secondary" className="font-normal text-muted-foreground"><Hash aria-hidden />{tag.name}</Badge></li>)}
        {extraTags > 0 && <li><Badge variant="outline" className="font-normal text-muted-foreground" title={t('moreTagsLabel', { n: extraTags })}>{t('moreTags', { n: extraTags })}</Badge></li>}
      </ul>}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3.5">
        <span className="flex min-w-0 items-center gap-2">
          <UserAvatar name={article.author.fullName} url={article.author.avatarUrl} className="size-6 text-[10px]" />
          <span className="truncate text-xs font-medium text-muted-foreground">{article.author.fullName}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {canSave && (saveButton ?? <ArticleSaveButton key={article.id} articleId={article.id} saved={article.saved} language={language} />)}
          <Link to={to} state={state} aria-label={t('readMoreOf', { title: article.title })}
            className={cn('inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-accent-text transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-ring', touch)}>
            {t('readMore')}<ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </span>
      </div>
    </div>
  </article>
}
